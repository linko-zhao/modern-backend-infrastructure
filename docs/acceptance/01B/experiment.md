# W01 · 01B 实验执行记录

## 预先判据

以课程提交 `3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd` 的 [week-01](../../../labs/week-01/) 原件为准。隔离环境只处理合成输入。唯一写者为本项目 API，每个场景用新 UUID 生成批次和业务键，批次内同一个 request_id，attempt 依次为 1、2。第一次业务输入固定为 sku-01 × 1。首次仅改变 X-Lab-Fault，第二次统一 normal。conflict 为独立负对照，仅第二次 quantity 改成 2。每个场景预设一个批次，两次串行发送，不做压力或分位估算。

|场景|首尝试的假设与预期|第二次与反证|
|---|---|---|
|normal|无故障，200、commit_ok、订单和事件各一条|同键 200、duplicate_read、同号同计数。缺行、多写或新号均不符|
|before|双插入后在调用提交前等待，504、明确 rollback_ok，独立读 0/0|第二次首次提交 1/1。第一次已提交、提前有行或第二次命中旧单均反驳预设|
|after|提交成功后等待，504、commit_ok、1/1|同键读回原号。若首尝试回滚，或终态后主库无行，不能接受解释|
|conflict|同 normal|409、conflict，原号及数量 1 不变。改写旧单或接受新意图均不符|
|recover|新键、撤去故障的 normal 路径|应复现 normal 的结果组合。持续超时则恢复未证实|

故障注入时点取对应请求的 before_commit_wait 或 after_commit_wait 阶段。没进等待分支不能声称注入成功。如果入口未超时，则超时窗口未复现。缺日志、读错实例、没有终态或回滚报错均单列未知。before 和 after 对照的是两个程序分支，前者还显式回滚，不能外推为 Envoy 超时触发所有系统自动回滚。

## 重做与复位

在全新专用 Docker 环境中复制上述目录，读权限应允许容器用户读取两个只读挂载。确认 127.0.0.1:18080 未占用且无其他操作者，若被占用就停止。不要对已有服务做健康探测。以下命令在副本目录的同一 Bash 中执行。先确认解析出的网络、卷与项目名前缀一致且均未存在。不要把 `-p` 仅传给 up，run.py 的 Compose 子进程也要继承项目名。

```bash
export COMPOSE_PROJECT_NAME="mbi01b$(python3 -c 'import uuid;print(uuid.uuid4().hex[:12])')"
export TMPDIR="$(mktemp -d)"
docker compose config
docker compose ps -a
docker volume ls --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME"
docker network ls --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME"
python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",18080))'
```

核实以上条件后再启动。每次运行前 run.py 通过入口请求 /healthz 并等候数据库可用。先查空库，若非空暂停。保存失败现场和原始输出再排查，不要跳过异常文件。

```bash
docker compose build api
docker compose up -d --no-build
docker compose ps -a
docker compose exec -T -e MYSQL_PWD=local-lab-only mysql mysql -ulab -Dorder_lab -B \
  -e 'SELECT (SELECT COUNT(*) FROM orders), (SELECT COUNT(*) FROM outbox);'
for scene in normal before after conflict recover; do
  python3 run.py "$scene" || break
done
docker compose exec -T -e MYSQL_PWD=local-lab-only mysql mysql -ulab -Dorder_lab -B \
  -e 'SELECT o.request_id, o.order_id, o.sku, o.quantity, HEX(o.intent_hash), e.event_id, e.aggregate_version, e.payload FROM orders o LEFT JOIN outbox e ON e.order_id=o.order_id ORDER BY o.order_id;'
```

核对 TMPDIR 中每个场景的 evidence.json、响应体、解析后配置和上述 SQL 输出。日志可在清理前用 `docker compose logs --no-color --no-log-prefix api` 及对应 envoy 命令补查。故障只影响单次传入请求。停止发流，保存数据，在原 Shell 再次确认项目名和容器归属，仅销毁本次一次性项目及其卷。

```bash
docker compose down -v
docker compose ps -a
docker volume ls --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME"
docker network ls --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME"
```

## 字段与采集边界

- run.py 的 recorded_at、started_at、client_finished_at、query_at 是采集端 UTC 时间，分别表示报告初始化、尝试开始、curl 返回、查询返回后打点。curl_exit 为进程退出整数，http_code 为字符串，二者独立。body 是文本。没有逐包记录，无法据此确定最后一字节发送时间。
- envoy 数组按 run_id 和 client_attempt 筛选，另核对 request_id。time 是请求开始，duration_ms 为入口单请求耗时（毫秒），upstream_attempts 是该请求上游尝试数，均按日志原类型保存。status、flags 和 details 是入口决定及其线索。api 数组按相同批次和 attempt 筛选，phase 为执行阶段，elapsed_ms 为校验请求体后至该阶段的整毫秒。只在组件内解释耗时，不用跨时钟时间差证明顺序。
- curl 上限 1.5 秒，返回后以约 0.25 秒外加读取开销轮询，8 秒为循环检查预算，单条命令另有超时。见 attempt_end 和入口记录才提取 terminal，只有白名单终态才发独立查询。query.tsv 三列为去重订单数、最小订单号（0 为无行哨兵）、关联事件数。解析后 orders/outbox 为整数，order_id 为字符串或 null。每次在下次发送前读取一次，缺失与报错不填零。最终 ledger 按 order_id 联接，检查 event_id、版本、意图和负载，不能回推第一次读取时所有明细。
- 故障等待最多两秒或请求取消，事务有独立五秒上下文。无 Kafka、投影、副本、其他写者或崩溃注入。未检验真实网络断连、提交回包丢失、断电持久性或并发同键争用。恢复仅表示新请求恢复正常结果，数据复位另看销毁记录。

## 运行环境与构建差异

2026-12-24 UTC，临时 Cloud Debian 13.7 x86-64，AMD EPYC 9V74 虚拟 CPU，外层 cgroup CPU 配额 400000/100000、内存上限 17179869184 字节。rootless Docker 29.9.2、Compose v2.40.3，无服务单独限额。仅在副本中将七个原件权限设为 0644 便于挂载，字节逐文件校验。项目 `mbi01b72a02f6bde88`，独立 default 网络和 db-data 卷，独占回环 18080。拉取指定的三种镜像。一次并行拉取 Envoy 的本地输出目标含未建子目录，在发出请求前失败，改正日志路径后成功。

第一次 `docker compose build api` 在获取 go-sql-driver/mysql v1.10.1 失败，报 `proxy.golang.org … tls: failed to verify certificate: x509: certificate signed by unknown authority`，尚未发业务请求。改用临时构建文件，只在安装依赖及编译时通过 BuildKit secret 提供环境已配置信任链，不关闭 TLS 或校验和检查，不改应用、启动命令或拓扑。以下为本次环境的替代构建步骤，正常信任环境可直接用原件。

```bash
sed 's|^RUN go mod tidy|RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt go mod tidy|' Dockerfile > ../Builder
docker build -f ../Builder --secret id=ca,src=/etc/ssl/certs/ca-certificates.crt -t "$COMPOSE_PROJECT_NAME-api" .
```

临时 Builder 的 SHA-256 为 `30aaedec41984a446ad3fbe0557dcc171f518be8b1af970f6c2688aa36a725a2`。evidence.json 的 Dockerfile 哈希对应 run.py 所在目录中的仓库原件，仅凭该字段不能还原环境适配。

## 第一批 · 原脚本，L3 执行且采集不全

[第一批原件](../../../content/01B/evidence/round1/) 的 r1-manifest.txt 给出起止时间、CPU 与内存配置、Docker 和客户端版本、镜像 ID 及 registry digest、空库、依赖、脚本错误与销毁输出。两批 manifest.txt 均仅移除行尾空白，JSON、解析后配置和 SQL 输出按原字节留存。通用镜像按 MySQL、Envoy、Go 顺序登记，API 为本地构建，只有 image ID。数据库新会话默认 REPEATABLE-READ、autocommit=1、read_only=0。版本与环境见各文件的 versions 和 image_ids。部署、运行与清理窗口为 01:31:12–01:33:12 UTC。每个 r1-场景.json 完整保留原 evidence.json，未填补空数组和 null。

五个命令均以 Incomplete evidence 结束。外层依次保存每份报告并继续下一个新键，未重发缺首轮证据的请求。以下按实际到达 API 的七次订单请求计，另有五次健康检查。每行末列为该场景结束后的补读，独立于 run.py。日志中客户端 curl 退出均为 0。

|场景|首次 HTTP / API 分支|第二次 HTTP / API 分支|原脚本缺入口及查询的尝试|补读订单数 / 订单号或哨兵 / 事件数|
|---|---|---|---|---|
|normal|200 / commit_ok|200 / duplicate_read|2|1 / 1 / 1|
|before|504 / rollback_ok|跳过|1|0 / 0 / 0|
|after|504 / commit_ok|200 / duplicate_read|2|1 / 4 / 1|
|conflict|200 / commit_ok|跳过，未检验冲突|1|1 / 6 / 1|
|recover|200 / commit_ok|跳过|1|1 / 7 / 1|

[r1-envoy.txt](../../../content/01B/evidence/round1/r1-envoy.txt) 是 `docker compose logs --no-color --no-log-prefix --follow envoy` 的全部 JSON 行，排除启动和停止文本，包含无业务键的健康检查。入口后续可见全部七次，before 和 after 的 details 均为 response_timeout、flags 均为 UT、耗时分别为 609、601 ms，各只发一次上游。没有日志刷出时间，无法根据 START_TIME 计算采集滞后或认定根因。r1-additional.txt 在 01:32:31–01:33:03 UTC 逐键另开 mysql CLI 会话，复用 run.py 中 SELECT，开启列标题。前两组在后续场景已开始后补查，后三组在各自报告生成后补查。r1-ledger.tsv 与全表 4/4 相符。补采说明发生了什么，不能冒充原观察窗口内已知，也不能填补三个从未发出的第二次尝试。

## 第二批 · 固定全组复验与独立补采

第一批已清理。第二批项目 `mbi01b2a97e3839aed` 使用同一个 API 镜像重新标记到新项目，本地 image ID 不变，重新建网、创建空卷、核对端口。在新副本上按相同顺序运行全部五组，调用 [observe.py](../../../content/01B/evidence/observe.py)，放在 week-01 副本上一级，替换上面实验的循环，其余上下线和查询命令不变。

```bash
for scene in normal before after conflict recover; do
  sleep 3
  PYTHONPATH=. python3 -B ../observe.py "$scene" || break
done
```

固定在每组调用前等三秒，独立采集器调用原 run.request，无修改保存 attempts。仅在未见入口日志时，加做 15 秒预算的只读轮询，以 supplement 中尝试序号字符串索引，记录开始、日志读取完成及实际查询时间。沿用原日志筛选条件与终态白名单，见入口、API 完结且成功查到两个计数字段后才能发送下一次。未重新发送原尝试。该外层采集策略在窗口外追加取证，可能允许原脚本会跳过的第二次，故两批不能合为同一种脚本成功率。默认脚本的 8 秒限制没有消失。重做遇到未知先停发复核，本次外层脚本对不同新键预设完整五组。

第二批第一次初始化 MySQL 时副本继承本机 umask，文件变为 0600，容器读取 01-schema.sql 报 Permission denied。还未发出订单请求。保留失败日志末行、退出和重启记录于 manifest.txt，只移除本项目已退出的 mysql 容器与本次初始化不完整的 db-data 卷，副本文件恢复 0644，重新建卷并检查空表。若复现实验所在机器限制容器用户访问，复制到专用目录后需提前确认只读配置与建表文件可读。

### 复验结果

入口耗时单位为毫秒，读数按订单数、订单号或 0、事件数排列，各组完整业务键和批次见同名 JSON 顶层。两批的数字订单号来自不同的空卷，不能跨批次关联。

|组|首次 HTTP / 耗时 / 终态|首次独立读|第二次 HTTP / 耗时 / 终态|第二次独立读|
|---|---|---|---|---|
|normal|200 / 51 / commit_ok|1,1,1|200 / 16 / duplicate_read|1,1,1|
|before|504 / 618 / rollback_ok|0,0,0|200 / 16 / commit_ok|1,4,1|
|after|504 / 609 / commit_ok|1,5,1|200 / 6 / duplicate_read|1,5,1|
|conflict|200 / 25 / commit_ok|1,7,1|409 / 8 / conflict|1,7,1|
|recover|200 / 65 / commit_ok|1,9,1|200 / 13 / duplicate_read|1,9,1|

[第二批原件](../../../content/01B/evidence/) 的 manifest.txt 记录 01:33:16–01:37:33 UTC 全过程，五组循环为 01:35:42–01:37:23。10 次尝试，curl 全部退出 0，7 次 HTTP 200，2 次 504，1 次 409。另有 5 条健康检查。5 次首尝试都在原窗口取得四层记录，5 次第二尝试都需要 supplement["2"] 才读到入口并查库。两次 504 均见 UT、response_timeout、request_canceled，分别位于明确回滚前和明确提交后。订单 3 仅在 before 首次事务内出现，复核订单 4 是第二次提交，不能按最终键有记录改判首尝试。ledger.tsv 的 5 个订单及 5 个事件逐一对齐，同一输入数量 1，事件 ID 为 order-created- 加各自订单号，aggregate_version 均为 1。冲突未覆盖 7 号订单。恢复在结果语义上复现基线，耗时差异未作归因。

**执行结论** 两批合计 17 次业务尝试。逐份解析 JSON，重算七个原件哈希，与现场响应体、解析后配置、API 日志、入口日志及镜像 ID 对照。第一批缺失已保留，第二批包含外层补采后的对照符合预设，完成隔离 L3 正确性实验。两项目均已执行 down -v，项目容器、卷、网络复查为空。仅阅读本次记录属于 L2 离线诊断。没有实测 commit_unknown 或只见零行后的晚提交，这类材料仍属 L1。该结论是执行者的核查记录，独立验收另列。

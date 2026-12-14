# 完整订单读链路：可复现方案与限制

## 1. 现状核对与准入条件

读取 #2 的 [原课审计](../../audit/baseline-audit.md)、[原 02A](../../../../lessons/week-02/02a.html) 的实验段、#6 的 [机制/图示/实现解剖](../content.md)。L1 为 100 条确定性等间隔请求、4ms I/O、串行 2ms 命令、1ms 返回、60ms client deadline，无真实 CPU/网络/取消；144 组模型回归不等于运行 Envoy。详见 [validation](../validation.md)。

| 当前 W01 文件 | 已有能力 / 不可直接复用的原因 |
|---|---|
| [compose.yaml](../../../../labs/week-01/compose.yaml) | MySQL、Go API、Envoy；Envoy 1.40.2；只暴露 loopback 18080；没有任何 cache service |
| [main.go](../../../../labs/week-01/main.go) | GET /healthz、POST /orders；事务插入 orders/outbox，request_id 幂等；没有 GET /orders/{id}、cache client、读路径指标 |
| [schema.sql](../../../../labs/week-01/schema.sql) | orders/outbox 及约束；订单/事件对账可继承 |
| [envoy.yaml](../../../../labs/week-01/envoy.yaml) | HTTP 路由及 timeout，W01 注入条件；无本课因子及独立观测配置 |
| [run.py](../../../../labs/week-01/run.py) | 写入故障与真值对账；不能当只读 open-loop load generator |

结论：完整链路需要后续 W02B 的只读接口、受控缓存 profile、固定发压器和观测器，不能假装现成可跑。隔离 Redis 探针见 §5，真实 I/O 饱和与 Envoy 池容量对照仍待补，不能以该探针冒充。使用新的 compose project/网络和数据库/缓存数据集，保留 W01；准入条件未满足时不得向 W01 发压或修改 W01。

### 后续 W02B 的接口准备清单（不在本 issue 实现）

- Go 只读 GET /orders/{order_id}（拟定契约，不是现有路由）；请求带唯一 request_id、run_id；响应应含 order_id、aggregate_version 与缓存命中标记，响应值与预置 MySQL 真值一致。缓存 timeout 作为明确错误或受控降级，禁止无条件回源；主实验固定 100% 命中，禁止业务写入及自动重试。
- 预置固定合成订单（建议 1000 个、seed=20261206）、相同 payload 大小和分布；如果研究 I/O，必须在所有线程对照中固定较大的合成响应字节数/并发连接数并报告具体值；主实验不预先保证能制造饱和。
- 入口 Envoy v1.40.2 H1 固定上游协议、worker 数、host 数、breaker priority DEFAULT、max_connections/max_pending_requests/max_requests、keepalive、预连接与运行开关；记录实际 config dump 与 runtime。Go 固定 cache pool/timeout、 goroutine 和连接数上限、路由及回源策略；Redis 8.12.1 或独立 Valkey 9.2.1，比较不混用产品。记录版本输出、镜像实际 registry digest/ID 及源码研究 commit（不声称镜像源码 SHA 已验证）；CPU quota/cpuset、cgroup throttling、内存、应用 CPU 和网络环境固定。
- 单独获取 MySQL 一致性快照，确认同一批只读订单的版本/值，实验前后 orders/outbox 记录数及被读取 ID 的内容 hash 一致（具体查询见 §4），不存在额外写副作用。预先配置权限为只读用户；如具体 schema 未含 aggregate_version，定义投影版本与创建事件版本对应关系，不新增字段假装已有。
- 发压器：预先生成请求表 (seq, request_id, offset_ns, order_id) 并记录 seed；单独调度发送与接收，固定到达率，不等待前一个响应；若负载端资源不足以按计划发出，记 missed 或实际 lag，不能改成闭环。每个请求客户端 deadline 固定，按同一请求归并最终分桶；每一响应验证 payload/version，拒绝日志可关联后再分类。记录单调时间，UTC 用于跨进程粗对齐，不以不精确时钟断言先后。

## 2. 实验矩阵（待实际执行；结果不预填）

先在隔离实例通过低到高的探索找稳定基线容量 C（处于业务正确、吞吐接近实际到达、失败不明显增长的实测范围），不要把 C 定义成模型 250/s 或 500/s。每个对照独立比较相同计划 rate，预热 10s、测量 30s、停止到达并排空至明确上限（如 2×客户端 deadline + 已配置的最大 server/cache timeout，记录超限仍在途）；采样周期建议 1s，记录实际时间。测试环境容量先协商上限，逐档 50/80/100/120% × C，有失败或 CPU/内存危险立即停压，不使用无界请求。每条件 ≥2 独立轮（新连接、同数据、恢复配置/预热），交替 baseline/changed/recovery 顺序降低时间漂移，记录实际全部轮、波动区间，不挑最好的一轮。

| ID | 基线 / 单变量 / 恢复 | 支持假设的联合证据 | 能推翻或限制该解释 |
|---|---|---|---|
| POOL | H1 一 worker、同 host；基线 max_connections=8（建议起始值），只降低至 1，复位 8；pending/active 预算固定，先验证实际占用与保持连接 | 相同实际到达、cache RTT/服务率基本不变；Envoy pending、等待时长或拒绝先增，恢复后减；若返回 503，核查 overflow  counters/access flag | ready 仍多但 active breaker 满；连接上限只影响建连、未达；cache RTT 已增长，不能从 gauge 单独归因 |
| IO | 静态重启 Redis（或 Valkey）io-threads=1，改变到 4，复位 1；其他配置、连接、负载、payload 固定；先确认 worker 实际启用 | 网络处理饱和、主执行时间未成主要限制、增加线程后 throughput/RTT/失败联合改善，实际 worker 活动增 | 线程没启用/发压端限制/主线程饱和，或 throughput/失败无改善；多个因素同时变不可归因 |
| SLOW | 同一 io-threads=4、固定负载；开启一次隔离有限只计算脚本（注入时刻/次数固定；无写），对照同一基线无注入，恢复移除注入；EVAL 客户端独立 | SLOWLOG EVAL 执行时间与同期 RTT 上升，Go/Envoy 持有资源延长、成功/失败按窗口统计；恢复后缓解 | 无可核实执行、观测错过、RTT 无同步变化或网络异常；加线程可能不改变执行阻塞 |
| SLOW-IO | 复用 SLOW 条件，保持注入与波形，只比较 io-threads=2 vs 4，再复位，独立启动 | 同时观察主线程执行证据与 I/O 活动；若慢命令持续拖延，说明更多网络线程未解除此条件下的执行瓶颈 | 两轮实际脚本时长/到达/环境差异大，不直接归因；不能声称所有慢命令均无改善 |

固定开关必须实查，H1/连接数仅在协议/资源选取明确时近似槽，真实 Envoy 有 shared breaker 和连接创建例外；不得假定 max_connections=1 精确等价 L1 slot=1。实际负载若触发 active breaker 优先，单独诊断，不改两个因子再称单变量。H2 如未来比较，另开对照，不与 H1 混入。脚本循环次数不意味着固定毫秒数；关注观测窗口中实际 EVAL 耗时及 PING/GET 延迟，不能等同 L1 第12条 40ms。

## 3. 采样流程

1. **准备**：在独立环境记录 manifest、镜像/版本、真实 config 和资源、初始业务快照；固定请求表、日志及时间窗口；校验客户端实际调度能力。
2. **run_id**：每次独立条件/轮次生成 ID，保存 baseline/changed/recovery 配对 group_id；Envoy access log 输出请求 ID、%DURATION%、%RESPONSE_CODE%、%RESPONSE_FLAGS%、上游 host 等，保留原始日志；是否存在独立 pool callback latency 需核实当前 log formatter，不假造字段。
3. **观测**：每秒使用测试环境保留的独立 admin 通道（仅本地）抓 Envoy /stats 的 cluster gauges/counters、缓存 INFO CPU/COMMANDSTATS/stats 与 SLOWLOG；主机每线程 CPU 和 cgroup throttling；Go cache call latency/pool wait /回源数。按 [数据字典](data-dictionary.md) 区分累计和瞬时。不同指标采样不同步，逐条记录 UTC/时间戳，避免把同秒相关当严格因果。
4. **注入**：保存实际变更生效或 EVAL 发送/收到时间；查配置、SLOWLOG 及回包；不把计划时间当实际发生时间。若无注入证据，记录“未确认触发”，仍保留原始结果。
5. **判据**：每个条件列计划/实发/missed、成功/超时/拒绝/其他错误/未终结；p95/p99 与成功样本 n、成功率与失败率、成功吞吐（30s cohort/30s，与完成时间窗吞吐另列）。观察窗口、采样缺失、重置、late response 和未知结果说明。若 p99 下降但成功率下降，不判优化；若实际送达率波动超预先约定容差（建议 >5%）或数据版本/命中率不同，标不可比而不丢弃原始记录。
6. **复位**：停止新增请求，记录排空与剩余请求；恢复 baseline config，验证实际配置，关闭隔离容器并仅删除自建测试资源，保存 cleanup。处理迟到/未知结果不要填作成功。实际执行后补记录具体命令/日志与清理。

## 4. 业务对账（完整链路必做、探针不冒充）

- 实验前后，独立 MySQL 查询只读合成订单的 order_id、sku、quantity 及 W01 已存在的 outbox.aggregate_version；以固定排序的结果快照 hash 对比，同时记录 orders/outbox count（只针对本实验独立数据库）；保存原始查询及快照。具体看 [schema](../../../../labs/week-01/schema.sql)，不添加不存在的 orders.aggregate_version。
- 每个成功返回的 order_id 与版本及内容符合预置真值；命中率 = 明确命中调用数/有缓存调用证据数，缺失未知，不强算。记录 cache timeout/error、miss、stale、回源数与上游状态；不得因 timeout 自动回源或判成 miss。
- 未发生新订单/outbox、无重复写、未访问生产数据。未知或错误保留；若逻辑/真值不符，即便 p99 下降也不通过。
- 仅探针：无业务 API/MySQL；检查空实例 DBSIZE 前后 0、PING PONG、EVAL 预期整数、无 key 写入（限定脚本 body）、专用容器确认移除。不能称订单对账通过。

## 5. 可立即执行的减小范围实验（非完整链路）

运行 [probe.py](probe.py)，不需要 Go/Envoy/MySQL：

```bash
# 在仓库根目录；需可用的本机 Docker daemon，且是隔离、授权的测试环境。
docker version
# 以下使用固定 Redis 版本 tag，运行时核对 server version 与实际镜像 digest。
python3 docs/v2/02a/evidence/probe.py --output /tmp/mbi-02a-probe-$(date +%s)
```

或手动运行 [CI](../../../../.github/workflows/02a-evidence-probe.yml)：`gh workflow run 02a-evidence-probe.yml --ref main`，随后用 `gh run list --workflow 02a-evidence-probe.yml`、`gh run view RUN_ID`、`gh run download RUN_ID -n mbi-02a-probe -D NEW_DIR` 获取；选择与触发 SHA/attempt 对应的运行，保留原始 manifest。CI 不自动或周期运行。

探针仅两条独立 RESP 连接（另有 admin），6s 闭环 PING、返回后等待 10ms；基线不注入，slow 在约 1s 后从另一连接发送有限无 key Lua，恢复无注入，两轮独立采样窗口（同一空实例，非独立主机或进程）；轮间 0.5s，SLOWLOG reset，快照前后 INFO/DBSIZE。PING 超时 3s 停止该轮，避免把迟到回复当下一请求；记录 partial。EVAL 与 PING 客户端单调时钟相对本轮开始；EVAL 客户端 RTT 不是服务执行时间，仅以实际 SLOWLOG 佐证。即使脚本太短、未采样到重叠或慢日志无记录，也不得暗示成功复现。闭环期间本来就会减少后续 PING 次数，不能把次数差解释为恒定负载下吞吐上限。固定 5M 循环，不开放任意脚本或任意服务器地址。记录真实来源与范围见 [run-record](run-record.md)。

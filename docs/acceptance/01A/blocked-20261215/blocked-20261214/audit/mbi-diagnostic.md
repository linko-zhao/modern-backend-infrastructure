# 01A《超时以后，订单到底成功了吗？》诊断版材料核查

**仅供诊断，S7 Blocked。** 运行 `mbi-20261214` 保留 Content Ready、Built，验证和发布字段为空。当前 HTML 只能用于复现和核查。未启动 S8，未替交付席签署验收，未改仓库或生产运行。核查时间为 2026-12-14 UTC。

## 版本和证据范围

- 按 AGENT.md、docs/production 的 README、domain、records 和 prompts 中的交付核查要求执行。原始记录根为 `/workspace/work/runs/mbi-20261214/`。下文 tasks、authorization、transitions 均相对此根。封存运行文件及 `docs/acceptance/01A/run.json` 的 SHA-256 同为 `e52498ea6b3da22fc8e1e0ff7cee5944541220fbf1be1b39fb69e2dd225f157b`。
- 回读 authorization/preview.json 和 implementation.txt，原件 SHA-256 为 `0543bb65384448e65cffe4f310bd3fc63f8c8697948dcc37a074adea2291aaa8`。仅首课隔离预览，禁止发布和调度。实际基线与 GitHub API `repos/linko-zhao/modern-backend-infrastructure/git/ref/heads/main`、本地 origin/main 同为 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。
- 候选提交 `822aae37a10acb4384746e0555433e4c024c9821e391d664de631f20adaec186` 的 15 项与 Git 对象匹配。按 records.md 排序并去掉自身 ID 后复算候选 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`。transitions 下三版 lesson-source.json 只有顶层 status 的值变化，摘要前缀依次为 6ac4396a14de、30407c7b38ba、886db72b8d04。
- 构建提交 `9e13453362199f240806e077a8079f8b7f55c53e03035f0e3197f194a5eea5e6` 的 42 个输入均与 Git 对象及现场一致。复算页面 `6647f3eaeeac40bf862582b93775e924677b7f0fc3e9ca1f7d9459b907029dc3`。实际打开 `tasks/build-52e432e54f26/artifacts/preview.html`，与同目录 repeat.html 和 `docs/acceptance/01A/01A.html` 逐字节相同。145373 字节，SHA-256 为 `3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec`。页首为「01A · 预览（未发布）」。
- 以本仓两份 schema 验证运行和 24 份报告。逐项核对任务、角色、轮次、人员、候选和页面标识、结果及回执摘要。24 个不同 agentId，回执均记 fork_turns 为 none，dispatch.json 或 packet.json 与回执相符。报告内文件引用及任务产物重算摘要，仓内 reports 下 24 份同名任务副本逐字节一致。此项证实记录能相互对照，不能独立证明平台上下文实际隔离程度，也未逐张重判全部截图。仓内 reports 为报告副本，原始日志、截图与回执另见下述证据包。

## review.md 的全部引用

构建读取 `content/01A/review.md`，SHA-256 为 `11ef7444f5191ae3feb5acc2a0e837715dbef4360b42a9f3f3c8c9cd0c73e205`。共 7 次引用、6 个不同目标，无显式片段。下表每次都打开并核对了目标和构建提交中的对应文件。短摘要均为 SHA-256 前缀。

| 行 | 目标 | 短摘要 | 实际落点和内容 |
|---|---|---|---|
| 3 | content.md | 57894ed16ca9 | 01A 唯一标题，10 个二级标题与元数据顺序一致。第 111、129、143 行分别是理解验收、参考答案和讲义。|
| 3 | sources.json | 0745cc051f47 | 26 个唯一来源 ID，32 个行号窗口。详细核对见后表。|
| 3 | replay.json | ea50123fd7f3 | 初始预测有四选项，五组均从 initial 开始，节点和边均存在于系统图。|
| 3 | order.svg | 4cafbd227b58 | 8 个节点、8 条边与模板说明第 79 行一致。客户端经 Envoy、API 到主库为实线，读缓存与投影共 5 条虚线。|
| 11 | ../../archive/2026-12-14/docs/v2/audit/baseline-audit.md | 429ef4790a52 | 原链接只到文件，手动定位第 50–57 行 §3.2。第 54、57 行明确合成判据缺版本、摘要仍可能被分类为符合，不能证明有可用的 L2 包。|
| 45 | timeline.svg | dda6e2e2c7fd | 600 ms 截止带两侧，甲等到取消再回滚，乙提交后等待。底部重试前查询分别为 0/0、1/1，图为假设顺序。|
| 47 | replay.json | ea50123fd7f3 | 再按第 51–55 行逐组核数、编号和重试，结果见下。|

第 5、16、18、40、45 行描述旧版。用 git show 回读 d96b8c8、51bc9dc3、2832938ec、b5e3d106c、ad88dfd2b8、d67493f084。51bc9dc3 仅改跨仓兼容记录。b5e3d106c 文稿第 63、67、149 行和回放第 38、73 行可定位同时就绪、客户端上限、冲突携带原编号和阶段标签。ad88dfd2b8 增加时间线，d67493f084 增加编号和基线重试。该版索引确有 18 条，当前补入 EA、EH、GT、HTTP、GP、GB、GW、CONN 共 8 条。旧稿未生成 HTML、未验 T12 的记述只适用于当时。未取得旧独立上下文和旧命令的原始凭据，不使用旧判词推导本轮状态。

## 当前内容与附件

- 正文的 10 处本地引用逐一对照。第 11 行的 #本课讲义、#理解验收和第 87 行的 #参考答案分别指向第 143、111、129 行，在 HTML 中也各有唯一 ID。第 15、53、65、177 行依次是 order.svg、timeline.svg、replay.json、sources.json。第 184、186、188 行指向 ../../labs/week-01 的 main.go、schema.sql、run.py。讲义及答案无额外文件链接。render.json 的 8 个目标覆盖 5 种绑定。7 份声明附件真实路径全部位于课目录或 labs/week-01，来源 ID 均可解析。
- T01–T05 对照第 3–59 行，35 分钟、客服预测和三项产出，K01、写入和投影边界，入口总预算、取消与提交竞争，系统图和反例均有对应段落。T06–T09 对照第 29–107、175–188 行及下表原件。订单与 outbox 用同一事务，重试前按业务键独立左连，首轮与末轮分开，不从 504 推导回滚。T09 只核实验设计。T10、T11、T13 对照第 111–173 行，机制、异常与迁移、讲义独读、复习卡及 01B 交接齐备。T14 见版本和保护核查。S4 同候选 teaching-4f1aa78447dc 与 technical-2355743d1bd0 均为 pass。教学建议 T-DING-01 仍有价值，丁的初判可先保留未知，看到 1/0 后才判记录矛盾。
- 工作台配置与回放每步原字段相同，初态和后续共 24 步，预算为 600 ms，首次上游尝试数为 1，计数单位为行。正常 5 步，101 首轮 1/1、重试 existing 仍 1/1。甲 6 步，rollback_ok 后 0/0，重试才创建 202 至 1/1。乙 6 步，303 首次 1/1，同键查回 303 仍 1/1。丙 4 步，早读 0/0，commit_unknown 后两项均 null，跳过查询和重试。丁 3 步，404 报称 1/0，推演停在矛盾处。若日志和终态满足条件，采集器只查两个字段是否存在，仍可能自动重试。仅 L1。L2 未取得，L3、Compose、上游测试、实机服务版本和跨机顺序均未实测。

## 来源窗口逐项回读

来源索引记录日期为 2026-12-14。本仓 8 项以 git show 读取完整固定对象并校验 SHA-256，7 份实验文件与当前文件全字节相同。SYS 固定全文摘要前缀 6703a3f20af5，当前 a2e40a213c37，差异为第 71 行之后追加生产说明，引用窗口一致。外部 18 项经 GitHub 接口独立打开每个带行号的 URL，另用 Git refs 回读 6 个 tag，均指向索引的完整 commit。ET、GT 仅核读测试。链接文字保留来源 ID 和行号，实际 URL 含仓库、版本及完整路径。

| 来源 | 版本 | 实际核到的内容 |
|---|---|---|
| [SYS L34-L62](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/curriculum-spec.md#L34-L62) | d96b8c8ee711  | 同事务、幂等、投影与观测契约 |
| [API L27-L209](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/main.go#L27-L209) | d96b8c8ee711  | 池上限 8、5 秒独立事务、1062、冲突 409 返回原编号，before 显式回滚，after 在提交成功之后 |
| [DDL L1-L19](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/schema.sql#L1-L19) | d96b8c8ee711  | request_id 唯一，事件主键、订单版本唯一及外键 |
| [RUN L15-L181](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/run.py#L15-L181) | d96b8c8ee711  | 四种安全终态、左连、1.5 秒 curl、同轮同尝试筛日志、字段存在触发重试 |
| [CFG L18-L51](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/envoy.yaml#L18-L51) | d96b8c8ee711  | 0.6 秒路由、0.25 秒建连、入口状态与尝试数 |
| [ENV L1-L35](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/compose.yaml#L1-L35) | d96b8c8ee711  | MySQL 9.7.4.1、Envoy v1.40.2，API 依赖主库健康 |
| [BUILD L1-L5](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/Dockerfile#L1-L5) | d96b8c8ee711  | Go 1.27.4 构建镜像 |
| [MOD L1-L5](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/labs/week-01/go.mod#L1-L5) | d96b8c8ee711  | go-sql-driver/mysql v1.10.1 |
| [E39 L1373-L1384](https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto#L1373-L1384)、[E39 L1710-L1722](https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto#L1710-L1722) | v1.39.0 8eea3285d6bd | 路由总时限默认 15 秒，0 禁用，含重试，单次未设用总预算 |
| [E40 L1414-L1425](https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto#L1414-L1425)、[E40 L1751-L1763](https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto#L1751-L1763) | v1.40.2 b2d89e0ae539 | 两字段语义与 E39 一致，单次含首次 |
| [ER L1370-L1458](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1370-L1458) | v1.40.2 b2d89e0ae539 | 收齐请求且有上游、正预算、无定时器时启动，超时重置在途流 |
| [ET L2090-L2175](https://github.com/envoyproxy/envoy/blob/v1.40.2/test/common/router/router_test.cc#L2090-L2175) | v1.40.2 b2d89e0ae539 | 模拟 400/320 ms 预算，160 ms 后 503，再过 240 ms 触发总时限、重置与 504 |
| [GC L582-L611](https://github.com/golang/go/blob/go1.27.4/src/context/context.go#L582-L611) | go1.27.4 7b2881024c95 | WithoutCancel 不继承取消，保留 Value |
| [GS L2292-L2334](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2292-L2334) | go1.27.4 7b2881024c95 | 先查上下文，再争用 done，等待活动查询，持连接锁调用驱动 |
| [DRV L15-L45](https://github.com/go-sql-driver/mysql/blob/v1.10.1/transaction.go#L15-L45) | v1.10.1 7ca26e801d13 | 连接缺失或关闭时报错，否则发送 COMMIT 或 ROLLBACK |
| [M84 L233-L247](https://github.com/mysql/mysql-server/blob/mysql-8.4.8/sql/transaction.cc#L233-L247) | mysql-8.4.8 0896fcd61dec | 检查通过后调用 ha_commit_trans(thd,true,…) |
| [M97 L233-L247](https://github.com/mysql/mysql-server/blob/mysql-9.7.4/sql/transaction.cc#L233-L247) | mysql-9.7.4 780b506e8296 | 会话提交入口与 M84 一致，未证与镜像补丁版等价 |
| [MH L1686-L1708](https://github.com/mysql/mysql-server/blob/mysql-9.7.4/sql/handler.cc#L1686-L1708) | mysql-9.7.4 780b506e8296 | all 为 true 时选 SESSION |
| [EA L1591-L1633](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1591-L1633)、[EA L836-L840](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L836-L840)、[EA L1288-L1296](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1288-L1296) | v1.40.2 b2d89e0ae539 | 替代码 NoContent、清理定时器、响应已开始可能只重置 |
| [EH L694](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.h#L694) | v1.40.2 b2d89e0ae539 | 默认 GatewayTimeout |
| [GT L873-L889](https://github.com/golang/go/blob/go1.27.4/src/context/x_test.go#L873-L889) | go1.27.4 7b2881024c95 | TestWithoutCancel 检查无截止、Done 与 Err 为空、保留值 |
| [HTTP L354-L360](https://github.com/golang/go/blob/go1.27.4/src/net/http/request.go#L354-L360) | go1.27.4 7b2881024c95 | 服务端连接关闭、HTTP/2 取消、处理器返回 |
| [GP L503-L511](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L503-L511)、[GP L1361-L1382](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L1361-L1382) | go1.27.4 7b2881024c95 | 事务绑定连接，达最大连接数会等待 |
| [GB L1864-L1874](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L1864-L1874)、[GB L1918-L1932](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L1918-L1932) | go1.27.4 7b2881024c95 | BeginTx 使用事务上下文并启动 awaitDone |
| [GW L2212-L2227](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2212-L2227) | go1.27.4 7b2881024c95 | 上下文结束后尝试回滚已开始的事务 |
| [CONN L460-L471](https://github.com/go-sql-driver/mysql/blob/v1.10.1/connection.go#L460-L471) | v1.10.1 7ca26e801d13 | 发送命令与读取结果头均可能报错 |

## 静态验证、实测缺口和保护检查

- 使用 Git 2.56.1 和 Python 3.12.14。对封存 preview.html 运行 `python3 -B scripts/validate-lesson.py`，退出 0，32 个 ID、1 个工作台。复核 C01–C04 的标题、目录八项、正文、单份默认折叠答案与讲义、两张 SVG 和来源 JSON 的 base64 字节、三段嵌入源码解码后与 API/DDL/RUN 窗口相同。C05 回读 build-52e432e54f26/evidence/command-7.log 的 36 项测试、0 失败，含拒绝恶意路径、坏摘要与受保护输出。C06 独立对比两份 HTML。此诊断未重新构建或执行负例。
- **当前失败项**涉及 C07、C08、T12、D04、D08 和键盘操作。回读同页 functional-9d503e1b54d9、visual-1dfcc92dc1ba 的 I16。复看功能席 evidence/impact320.json、impact390.json、impact1440.json 及 320 的 forward、space 和 390 的 forward 截图。答案→源码→刷新→后退→Tab 至讲义→前进后，320 和 390 宽下焦点仍在高 44 px 的讲义摘要，顶缘分别为 −12.42 和 −12.30 px，底缘都在高 65 px 的顶栏之下。320 按空格误展开讲义，源码离开视野。1440 宽下 y=99.75 px，仍可见。HTML 第 1153–1160 行只检查是否越出整个视口，遗漏顶栏。功能席判 open，视觉席判 residual。P2 的隔离试修未进入当前页面，不能解除硬检查失败。I15 的手动滚离后续读跳转也需保留。此诊断使用原始浏览器证据，未另跑浏览器、缩放或视觉全矩阵。
- 核查工作树 HEAD 为 `91f14450ef98b49dcd56c2c169063105d8a22c17e4175269057727372f63018e`。以授权基线作为 BASE，执行 `git diff --check "$BASE"`、`git diff --exit-code "$BASE" -- index.html lessons archive .github/workflows`、`git diff --exit-code "$BASE" -- labs`、`git status --short --untracked-files=all`、`python3 -B scripts/test-release-index.py` 均退出 0。索引实见 0/96、32 周、5 个旧 URL、234 个归档文件哈希通过。工作树对基线 31 个已跟踪变更均在授权根内。核查时另有 content/STATUS.md、docs/acceptance/01A/README.md 的工作区修改及 docs/acceptance/01A 内诊断 HTML、运行和报告副本，均在授权范围内。忽略文件 130 项均在 node_modules，未见忽略的课件、实验或正式入口改动。未触发外部调度，未检查调度服务后台。
- 内容整改 0/3，页面整改 3/3。保留当前运行断点和原始报告。恢复需先解决页面整改权限及预算约束，再由独立构建和双审在同一新页面复核上述路径、上下滚动、缩放和其他必验项，满足门禁后才可启动独立交付审查。


## 打包后的复核

核查过程中主控另行整理证据包。在 HEAD `ff698320183234bf8c39e3e95ac6e879315c10dd5dee737c763b27abea72060c` 再次执行上述保护命令，均退出 0。相对前述工作区新增改动仅在 content/STATUS.md、docs/acceptance/01A，正式入口未变。进度表现已记录 Built、S7 Blocked 和未发布。在 docs/acceptance/01A 执行 `sha256sum --check --quiet SHA256SUMS`，当时清单 70 项全部吻合。逐项打开 evidence.zip 与 6 份 screenshots ZIP，将 `mbi-20261214/` 下 3154 项（含 2010 个 PNG）同运行根原件逐字节比对，无重复或差异，含 run.json。另有 211 项不在该运行前缀下，未逐项核对其来源。该核查只覆盖上述时点和版本，后增文件与远端推送不在范围内。

# M1-04 取档和证据复核

本入口用于 [#30](https://github.com/linko-zhao/modern-backend-infrastructure/issues/30)，与 [C03–06](integration-contract.md)、[01B 固定指针和保护范围](domain-boundaries.md) 配合使用。默认生产链保持 legacy。运行结果不改变选课、审批、实验、发布、进度或调度。

## 本阶段复验

从仓根运行 `python3 -B -m unittest discover -s scripts -p 'test_toolkit_evidence*.py' -v`。Python 3.12，标准库和 Git。需要有固定历史对象的 SHA-256 仓库，缺件须由获授权人员按固定对象号补齐，不跟随分支尖端。测试用独占临时目录，历史测试只读取档，命令与输出用合成回执，不需要安装 03 或运行 Toolkit。

- [领域模块](../../../scripts/toolkit_evidence_domain.py) 从历史起点 `3672bde…` 核实验基线，从 `d2f5648…` 取 01B，按固定记录 `0a0b525…` 对照两树、inputs.sha256、candidate.json 与 toolkit-38.md。将正文、可选增强与实际资源共 33 件放进 source。两份研究与实验说明和七件 labs 原件仅用于复算历史 42 件教学快照。历史 candidateId 为 `bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9`，33 件共 177820 字节，inputDigest 为 `1b7f1acb6c127256c0580da58388002a98a97225d60d29bedda4a5ac3ddf4da3`。origin.baseCommit 表示历史课程起点，运行时的仓库提交单列在 Local.head。
- [公共取档和快照](../../../scripts/toolkit_evidence_inputs.py) 直接读 Git blob，禁替换引用，Git 100644、100755 分别映射成 0444、0555，目录 0555。明细按 NFC 路径的 UTF-8 字节排序。C06 的 H 取规范 JSON 原字节 SHA-256。新候选 candidateId 等于 H({"schema":"candidate.v1","files":完整 F[]})。本入口只开放固定历史课，新候选需另审并固定清单。配方 buildId 按 C06 汇入候选、输入摘要、模式、显式增强选择、三锁、适配器及 runtime。随机 UUIDv4 每次独占新建。
- [回执复核](../../../scripts/toolkit_evidence_receipt.py) 从命令原流、环境、原始 cwd、暂存位置和提升后实物复算。目录形态核隐藏清单及自身字节。公共代码和公共测试按 D01 与 MAR 对齐，领域凭据和历史测试各仓维护。

## 仅供 05 获批后的使用说明

先按 [安装说明](../../../tools/learning-toolkit/README.md) 核三锁、离线安装、浏览器与字体，核准同一仓库副本的 03 和 04。仓库、外部保护对象、缓存、运行根、失败根均须隔离，运行中不可有并发写入。下表中路径均用真实绝对路径，保留外部来源、只读取值的时点及复核依据。

|环境变量|含义|
|---|---|
|TOOLKIT_RUN_ROOT、TOOLKIT_FAILURE_ROOT|两个互不嵌套、由当前用户独占的仓外目录，权限 0700。回读时沿用原位置|
|TOOLKIT_PR|受信采集方提供的只读 GitHub #25 状态 JSON，只取 number、state、draft、head.sha 和 base.ref，保留 head、base 两层对象结构。应为 25、open、true、固定头和 main|
|TOOLKIT_AUTOMATION|必填，指向受信采集方提供的仓外只读 JSON。按 C06 显式提供退役决定投影、暂停状态或已删除状态，三者互斥，缺件即停|
|TOOLKIT_DELETION_SHA256|仅在已删除时设置。独立授权验证方核验调度删除回执原件和当前权威缺席后，提供完整 deleted 对象的 C06 核准摘要。禁止采集方从待验文件自行核准|
|TOOLKIT_PREVIEW|获准保护的预览文件或目录本身。仅在父目录可枚举且确实未列出该名称时记缺席。不可访问即失败|
|TOOLKIT_CLOUD_PREVIEW_ROOT|本次 Cloud 取证必须指定当前工作区中经独立核准的仓外预览直接父目录，同时核准目标名称。不得临时挑选空目录或改名取证。个人设备的预览不在范围内，不访问、不作验证结论|

MBI 调度身份取自[历史审计](../../../archive/2026-12-14/docs/v2/audit/baseline-audit.md)的任务标识。去掉 `Automation_` 前缀后，按 32 位小写十六进制原文的 ASCII 字节计算 SHA-256。retired 与 deleted 均须匹配领域模块固定的 `AUTOMATION_ID_SHA256`。不公开原 ID 或凭据。

- 退役按所有者批准的 M1-04 方案 C，仅含 id、`status="retired"`、`scope="legacy-personal"`、`decision="owner-approved-m1-04-c"`、`deletionEvidence="unverified"`。独立验收方核对已合并的 C06 决定、本仓身份与范围。可复用静态投影，无需调度查询或删除回执。投影不能自行证明授权，禁止附带 enabled、receipt、approvedSha256 或其他字段，`TOOLKIT_DELETION_SHA256` 连空值也不得设置。
- 沿用暂停或删除路径时，独立授权采集方仍须前后核实当时实况、权限、来源与采集时点。暂停仅含非空白字符串 id 和布尔值 enabled=false，不设删除核准。已删除须另核仓外的回执原件、核准摘要与两端权威缺席依据。停止运行、允许删除、空列表或查询不可见均不能证明已经删除。不得自动降级。

三条路径均在前后重读同一路径，封存两端见证，离线回读时逐端核验并复算 schedule 的 H(完整对象)。MBI 不采集个人学习进度，不设置 `TOOLKIT_PROGRESS`。主控仍须前后独立只读核对远端 main、候选 #25 及其固定头、归档和冻结引用，提供当时的 PR 投影，不得用测试值或旧导出代替。工具不连接远端、不验证身份凭据或采集时效，复核者须查原始依据。取档与记录目录由固定 Git 对象独立计算。前后另存全仓 Local、索引与 Git 状态原流、外部明细，比较 RFC 6901 字段及条目路径，任何漂移或必需证据缺失均阻断。

```bash
python3 -B scripts/toolkit_evidence.py doctor --mermaid
python3 -B scripts/toolkit_evidence.py check --mode single
python3 -B scripts/toolkit_evidence.py build --mode single --enhanced
python3 -B scripts/toolkit_evidence.py build --mode single --enhanced --peer "$FIRST_UUID"
python3 -B scripts/toolkit_evidence.py verify --run "$RUN_UUID"
```

每次运行标准输出给出 UUID。单文件和目录分别传 single、directory，Plain 省略 --enhanced。四组各跑两次，每组第二次只与同组已封存的首跑比较。保留完整目录和交接摘要。先查失败根同 UUID 的 failure.json 和外层 stderr，再核 handoff.json 的 F[] 与可信交接摘要。control 保存 manifest 原文、请求、回执、外层调用与前后凭证，evidence 保存七份 JSON 和 commands 原流。只读回验需有同一仓库快照、三锁、适配器与固定 Git 对象。摘要只用于校验完整性，交接摘要需独立保管。

退出 0 仅表示该次执行成功。首跑待对照时复现项 skipped。CLI 内容错误保留 1，其他错误或缺证返回 2，按各记录 errorSource 区分 toolkit、adapter、evidence。未执行项不报通过。失败运行和残片原位保留，查明原因后以新 UUID 重试，不覆盖、补签或回填。通过复验也不替代 V08–16、T 与适用 D 门禁或 L1/L2/L3 专业核验。

## 故障回读

等待适配器期间发生中断，即使没有外层调用结果，仍按请求回读已落盘的完整命令前缀。保留原异常和各阶段实测结果，不推定外层退出码，不补写回执，总判 2。诊断的 file 字段仅在 code 为 USAGE 时允许空串。

- 两个仓外根均须避开当前仓登记的所有工作树、独立 Git 目录和公共 Git 目录。Git 对象号按本仓对象格式核对完整长度。
- 只有省略 `--peer` 才是首跑。空串、非规范 UUIDv4、本次 UUID 或非 build 动作指定 peer 均阻断。
- 回执缺失、外层 stdout 不符或任一命令日志不全时，逐阶段核验到最后有凭据的命令。先从 result.json 与 adapter.stdout 分别识别已声明的命令，再按磁盘日志核实结果。中间整组缺失或任一方列出但未留日志的阶段按缺证拒收，即使 commands 目录整体缺失也记 fail，不补造退出码。stderr 缺损仍保留已核验的 stdout 诊断，其他完整阶段照实记录。成功回执不能留有 stage，含失效链接。CLI 原码与适配器归因不同时，另核适配器 stderr 的异常信息。无依据的错配按证据失败处理。
- 两路外层日志分别封存。写失败时保留调用结果与另一流，尽力把原始流和 failure.json 写往外层失败根，运行内不封存 handoff.json。外层也无法写入时从调用端 stderr 核对失败信息。
- 信号沿用 Python 标准名。SIGRTMIN 与 SIGRTMAX 之间的实时信号用 SIGRTMIN+十进制偏移表示，例如 SIGRTMIN+1。范围内无标准名的其他信号用 SIG 加编号。信号中止时 exit 与 launchError 均为 null，保留已捕获的原始流。

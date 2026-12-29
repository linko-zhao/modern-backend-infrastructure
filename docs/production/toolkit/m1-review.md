# M1-07 · MBI 跨仓一致性复审

**建议 MBI 准入 M2，范围限 S1–S8 接入工作，暂缓生产切换。** 依据 [#26](https://github.com/linko-zhao/modern-backend-infrastructure/issues/26)、[#33](https://github.com/linko-zhao/modern-backend-infrastructure/issues/33) 和 [MAR #42](https://github.com/linko-zhao/mini-agent-runtime/issues/42)，两边 01–06 已验收关闭，原生前置 [#32](https://github.com/linko-zhao/modern-backend-infrastructure/issues/32)、[MAR #48](https://github.com/linko-zhao/mini-agent-runtime/issues/48) 均完成，有效阻塞为零。[MAR #49](https://github.com/linko-zhao/mini-agent-runtime/issues/49) 独立裁决。固定版本未见未结 P0/P1 或未授权偏移。保留风险只在隔离样本接受。最早不能沿用的生产结论在 **S1**，首个直接输入冲突在 **S3**，页面仍缺 **S7/T12** 合格证据。

准入依据是固定工具、原生候选、双轮复现及首课恢复均有独立证据，未解事项可定位到下述责任阶段。前提是本仓 07 独立审验通过、保护区复核无漂移，M1 收尾后另获 M2 明确授权。任一失效则暂缓，退相应项补证复审。此文只新增 `docs/production/toolkit/m1-review.md`。本轮独立审查、验收和收尾仍待另判。不进入 M2，不改变 legacy 默认、课程状态或任何权限。实现接入、切换、发布与调度分别核权。

## 固定基线与审验链

下表均为 MBI 在前。按 [MBI main](https://github.com/linko-zhao/modern-backend-infrastructure/tree/e8af6d09d3a0103e07de99b98006389fef9f74b668a1f01258d3ac6d886638be) 与 [MAR main](https://github.com/linko-zhao/mini-agent-runtime/tree/90e8f884829d77e87c64c3d3e43eae9766a26006) 的第一父链倒查八次合并。两仓分别自 `3672bdedd068`、`c51df8b27774` 净增 27 件（专项文档 9、脚本及测试 11、隔离工具 7）。无既有文件变更。PR 链接附送审头 → 合并提交短号。核过第二父与 PR 头，除并行 04 合并树另含已合入的 03 三文件外，合并树与送审头一致。

|任务|MBI|MAR|独立审查、整改与验收依据|
|---|---|---|---|
|01 契约|[#34](https://github.com/linko-zhao/modern-backend-infrastructure/pull/34) `6acf93d1d338→c8598ae9b62f`|[#50](https://github.com/linko-zhao/mini-agent-runtime/pull/50) `0e1c5c2ff9a3→3756f212a633`|[MBI 验收](https://github.com/linko-zhao/modern-backend-infrastructure/issues/27#issuecomment-8146667342)、[MAR 验收](https://github.com/linko-zhao/mini-agent-runtime/issues/43#issuecomment-8146666118)及 22 项对照。P1 保护快照，P2 路径、异常和双席条件整改复核，MAR 引源 P3 由发行说明补证。17 场景为设计推演。|
|02 安装|[#35](https://github.com/linko-zhao/modern-backend-infrastructure/pull/35) `ffe168ebfc85→f2c29f1b706d`|[#51](https://github.com/linko-zhao/mini-agent-runtime/pull/51) `820759316c69→81a4db2a7f3d`|独审发现三项 P3。误认 SVG 图标、错包与缺包混淆、浏览器错误判据过宽，改验实际图节点、实测摘要与退出码加诊断。复审、独立实装和跨仓复核通过。|
|03 调用|[#36](https://github.com/linko-zhao/modern-backend-infrastructure/pull/36) `4aa25921ca07→292d638e819b`|[#52](https://github.com/linko-zhao/mini-agent-runtime/pull/52) `6077e633930f→95435d4e6921`|初稿未达 D01，见下。P0 首写与日志目录绑定、P2 来源与诊断、实时信号和硬链接假覆盖、P3 doctor 环境覆盖均整改。双 Git 格式各 21 例通过，另有实包合成验收。|
|04 取证|[#37](https://github.com/linko-zhao/modern-backend-infrastructure/pull/37) `4db609f007be→dbf6a767e28f`|[#53](https://github.com/linko-zhao/mini-agent-runtime/pull/53) `edb8028c7ae0→2f636559e7a1`|两边初审均退修，末次独立验收 33/31 例。共同整改 P0 工作树及 Git 目录，P1 回执中断和外层流丢失。空 peer 与残留 stage 在 MBI 为 P1、MAR 为 P2，均按阻断修复。|
|04 兼容|[#38](https://github.com/linko-zhao/modern-backend-infrastructure/pull/38) `381f5e5eafb2→491b334b602f`|[#54](https://github.com/linko-zhao/mini-agent-runtime/pull/54) `b44b30b28a6b→c29b84e82c15`|新增独立核准的删除凭据与 Cloud 预览边界。缺席与内容为 null 的文件、树与同描述文件可同摘要。MBI P1、MAR P0，补对象类型检查及双向负例，复审验收通过。即使 changes 空仍查 status、reason。|
|04 方案 C|[#39](https://github.com/linko-zhao/modern-backend-infrastructure/pull/39) `e7518068cf99→34808ac2f74b`|[#55](https://github.com/linko-zhao/mini-agent-runtime/pull/55) `788c77b902e6→bb7a8553fcf9`|独审、验收与跨仓交叉身份负例通过。仅绑定各仓历史个人任务的所有者退役决定，保留暂停与已独立核准删除格式。退役时删除证据仍未验证。|
|05 复现|[#40](https://github.com/linko-zhao/modern-backend-infrastructure/pull/40) `251da3cb0abc→eb82dfd38bfc`|[#56](https://github.com/linko-zhao/mini-agent-runtime/pull/56) `c8c79c231ee7→bb9e2f12d0b9`|[MBI 回读](https://github.com/linko-zhao/modern-backend-infrastructure/issues/31#issuecomment-8177148621)、[MAR 回读](https://github.com/linko-zhao/mini-agent-runtime/issues/47#issuecomment-8177157554)。独立审查、原位 verify 和跨仓复算。MAR 首次浏览器预检只有补记，缺原流及精确码，P3 接受限预检，环境席下次完整留存。|
|06 验收|[#54](https://github.com/linko-zhao/modern-backend-infrastructure/pull/54) `df1600ee0fe0→e8af6d09d3a0`|[#65](https://github.com/linko-zhao/mini-agent-runtime/pull/65) `0b9d1048a2ee→90e8f884829d`|独立功能、视觉、专业、故障、恢复五岗，另有分仓审查、验收与跨仓复核，均保留下表限制。功能、视觉测 05 各首轮搬移件，专业另核复跑。06 新建产物另与 05 对齐。|

04 多轮补验另追到 P2 对象号缩写、诊断类型与退出归因、工具重读失败、等待中断、早槽损坏遮蔽后槽、缺日志目录误判跳过，以及 P3 空诊断路径和异次回执干扰。末版 [receipt](../../../scripts/toolkit_evidence_receipt.py) 的 `report/logs/receipt` 逐槽核实同次声明与原始流，保留已尝试阶段，缺证拒收。03/04 跨审 P3 仍接受为部署限制，Git 全局配置可能造成状态流不一致。环境席按 05/06 独占副本、空 HOME、固定 PATH 复核索引和原流，差异即停。

**D01 从初稿到合入。** 比较 [MBI 初稿](https://github.com/linko-zhao/modern-backend-infrastructure/commit/e60350d8e276ccf6bc403f08d6c23ff9e28f7791048a36739c08f6f49f24a6f9) 与 [MAR 初稿](https://github.com/linko-zhao/mini-agent-runtime/commit/43fe089aa623c0e7937d773572e63249fb9c5cae)，适配器 SHA-256 前缀分别为 `14b71d3323bb`、`226c73b3904e`，测试为 `bcda0b2a73ec`、`ad8636d810c4`。MAR 初稿接受 40 或 64 位且未确认清单为 blob，MBI 已按 HEAD 全长和 blob 核验，多 `test_abbreviated_origin`。可能误收缩写或目录展示，属曾经的公共偏移，无领域豁免。03 验收头至今，[适配器](../../../scripts/toolkit_adapter.py) 与[测试](../../../scripts/test_toolkit_adapter.py) 两仓分别同为 `a0f496ddc748`、`6a142709e81f`，均核全长、blob 和缩写负例。SHA-256 仓与 SHA-1 仓分别使用 64/40 位 Git 对象名。

## 冻结契约对照

按 [C01–C08](integration-contract.md) 与 [V01–V16](verification-matrix.md) 评判，SHA-256 前缀 `b21804061ec3`、`bc62bb12406e`。A 表示公共一致，B 表示独立等效，C 表示必要领域差异，D 表示未授权偏移。当前 27 件中 19 件同字节。差异限领域模块及测试、领域边界、取证说明和两轮报告与索引。以 [MBI 领域](domain-boundaries.md) 和 [MAR 领域](https://github.com/linko-zhao/mini-agent-runtime/blob/90e8f884829d77e87c64c3d3e43eae9766a26006/docs/production/toolkit/domain-boundaries.md) 解释，未见现存 D。

|项|MBI|MAR|判定、责任及失败处置|
|---|---|---|---|
|C01 工具锁|[三锁](../../../tools/learning-toolkit/toolkit.lock.json) 及相对 tgz|同版同字节|A · 工具席锁定 `package.json/package-lock.json/toolkit.lock.json`，依次 `8cfc920d05db/bfa11e92a780/e56653c6fe44`。异常停装，不取全局包。|
|C02 规范|[正式原件](../../../tools/learning-toolkit/authoring/learning-toolkit-authoring-1.0.md) `a46230ed7483`|同件，均替代试产 `7ee0b18ff447`|A · 规范席重审同名版本的 Mermaid 配置禁令、精确章节绑定、可信脚本整页权限、隐藏文件和许可。漂移隔离再审。|
|C03 原生输入|[记录](https://github.com/linko-zhao/modern-backend-infrastructure/blob/0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137/docs/acceptance/01B/toolkit-38.md) #25，`d2f5648d239f:content/01B`|[记录](https://github.com/linko-zhao/mini-agent-runtime/blob/e7541a8424e99f5226642a5784c938617d3b64fc/docs/acceptance/L02/input.json) #41，`2be7ae3bcd87:docs/course-v2/l02-candidate`|A/C · 取档席只读两 Draft，均用 content.md、显式可选 render.json 和引用资源。Plain 仍冻结全量，管理件分离，漂移拒绝，禁追新头。|
|C04 适配|[接口](adapter.md) doctor 可选 --mermaid，check/build 指定 --input、--mode，可选 --render|初稿差异已消除，同测试和本地公开 CLI|A · 适配席核请求与冻结，build 另需 --output，先 check 再生成。原始 JSON、两路流和警告保留，CLI 0/1/2，adapter 或 evidence 异常 2 分源拒收。|
|C05 输出|01B 增强单页为主|L02 同选路|A · 构建席仅仓外新根，核绝对 stage 和清单、复扫输入及保护后无覆盖提升到 product。失败保留旧预览和残片，禁改 HTML 或转 Plain。|
|C06 证据|历史 candidateId `bb820ce6cbea` 绑定 42 件，33 件摘要 `1b7f1acb6c12`|历史 `e6a0d7346bb9`，11 件摘要 `114d73c3d9d3`|A/C · [取证席](evidence.md)复算三身份、七记录及原流。MBI 保护 #25、目录、实验，MAR 另核工程、归档和进度。任一失配停交。|
|C07 专业|K01 订单，T01–14、适用 D01–10、L1–3|K1 消息、固定 Go 与 Scenario|C · 功能与视觉核公共项，专业席分仓核反例。公共通过不能替代课程验收。|
|C08 恢复|[01A](../../acceptance/01A/README.md) Verified，未发布|[L01](https://github.com/linko-zhao/mini-agent-runtime/blob/90e8f884829d77e87c64c3d3e43eae9766a26006/docs/acceptance/L01/README.md) 冻结未发布|B/C · 恢复席停显式新路、核原件并回读旧链。原生稿暂停，保留证据。升级另批另锁，重做 C01–07。|

[上游 #38](https://github.com/linko-zhao/learning-toolkit/issues/38) 试产、[#46 复验](https://github.com/linko-zhao/learning-toolkit/issues/46#issuecomment-8137729283) 和[正式发行](https://github.com/linko-zhao/learning-toolkit/releases/tag/v1.0.0)只作来源参照。复核以本仓 [05](reproduction.json)、[06](acceptance.json) 和 MAR [05](https://github.com/linko-zhao/mini-agent-runtime/blob/90e8f884829d77e87c64c3d3e43eae9766a26006/docs/production/toolkit/reproduction.json)、[06](https://github.com/linko-zhao/mini-agent-runtime/blob/90e8f884829d77e87c64c3d3e43eae9766a26006/docs/production/toolkit/acceptance.json) 为索引。操作与失败原件按两份验收报告同号行定位，见 [MBI](acceptance.md)、[MAR](https://github.com/linko-zhao/mini-agent-runtime/blob/90e8f884829d77e87c64c3d3e43eae9766a26006/docs/production/toolkit/acceptance.md)。

|项|MBI|MAR|判定、责任及处置|
|---|---|---|---|
|V01 发行|清单 `dbfce02ec469`，包 `0b2602b0dd5c`|同五件，包内 31 件|A · 发行席核正式 `9ee87a14b352` 和构建 `b2b59e271805` 同树 `7875aaf93a15`。错件重取。|
|V02 安装|干净、搬移、断网复装及中文 Mermaid|同测，06 均按锁离线复装|A · 环境席守 Node 22.13.0、npm 10.9.2、CLI 1.0.0、LDS 0.3.0、Chrome 158.0.8127.88 和沙箱。缺件停用。|
|V03 输入|inputs.sha256 33/33，另核两说明、七 labs|SHA256SUMS 11/11，含七 Go|C · 取档席比双提交路径、模式、blob，增删改或越界即阻断。|
|V04 普通|两形态含诊断卡和讲义|含三题与静态答案|B · 构建席核无配置与旁置坏配置等产物，误加载退适配器。|
|V05 增强|20 预览、三章折叠、一工作台|7 预览、答案折叠、一工作台|C · 作者核唯一绑定，冲突 check 1，停交。|
|V06 双形态|普通单页/目录、增强单页/目录为 1/37/1/38 件|同序 1/14/1/15 件|B · 构建席核自含或整体搬移含隐藏清单。漏件重建。|
|V07 重复|每轮 77 件，主预览 `c423915f700b`|31 件，主预览 `9f4ab0f01ba5`|A · 05、06 各两轮，逐组同配方、同产物，check/build 0 无诊断。取证席保留差分并查因。|
|V08 离线|中文空格路径搬移 32 格|同矩阵 32 格|A · 功能席 file://，四版 × 320/390/768/1440 × 脚本两态，CDP 离线加拦截。外联即查资源。|
|V09 降级|214 文字处、两图和样卡|108 块与静态题|B · 功能席另阻动态构造、令单实例失败。教学缺口退作者，扩散退工具。|
|V10 导航|1,056 次激活，键盘另测，F01 仍有偏差|键盘目录 448、答案 96，多章异常|B · 导航席留片段、焦点、坐标，复验见下。|
|V11 图示|两图，320 双轴到 242/367、586/830|440×967，双轴到 146/438|B · 视觉席核原图、适屏、退出返焦，裁切停交。|
|V12 下载|928/928，另核目录副本 464|224/224|B · 功能席逐链接空目录核建议名、保存名与字节，差异追原件。|
|V13 源码工作台|正文 256 段、预览 320 段，三案 96 轮|预览 112 次、48 条路径 160 步|C · 专业席核行号、预测、复位和静态答案，复制保真另列。|
|V14 滚动|往返 5,780 点，局部 1,184 次|2,644 点，局部 480 次|B · 视觉席各 32 格常规加 32 格原生 200%，固定宽无整页横溢，跨宽另验。|
|V15 失败|64 测试，77 件哨兵 231 对|61 测试，31 件哨兵 228 对|B · 故障席核坏包、冻结删件、无浏览器及拒写报 adapter 2，真实缺引用 toolkit 1。锁再入、别名、信号和缺证保现场，证据失败另报 2。|
|V16 许可回退|旧链双卷再覆五卷，重建 `4d9b9b8cb7d4`，24 状态|纯导出缺 sourceSha 首败，带 Git 对象重建 `4cbadc5450d0`，33 状态|B/C · 恢复席均 cmp 一致。四入口各保留 MIT 注释 1,657 字节，规范、工具、LDS 八件及锁与素材分别核权，禁独立外发。缺权停交。|

## 未修风险与复验责任

以下均沿用 06 索引编号和级别。仅接受隔离验证的残留，未获生产豁免。重建后用新身份重验原序列与邻近场景，保留首败。遇阻断学习、状态丢失或无法恢复立即停验升级。

|项|影响与实测恢复|责任与复验标准|
|---|---|---|
|MBI-01 P2|F01 三题→讲义→源码，后退、前进、刷新、重选源码、再后退。首轮前进刷新正常，增强再后退 8/8 片段指讲义而焦点仍在源码。重选讲义或新开深链恢复。|Toolkit/LDS 导航席复测 320×640、1440 宽，350/1,250 ms，两形态两脚本、逐步 Tab 与无 Tab。标题可见、片段一致、开脚本正确移焦且不抢焦。|
|MBI-02 P2|展开长章至 78% 和页尾，活动项出界。内滚目录 785/532/532 px 找回。|工具页面席测 1200/1440/1600 宽、收展、主动滚动及 200%，高亮可见且正文焦点不跳。|
|MBI-03 P2|两增强版甲案 1/4，320→1440 后下一步顶距 −2913.48，步骤保留。Tab 到复位再反向可见。|页面与 MBI 工作台席测三案、双向变宽、字号、缩放与 Tab，焦点保持可见。|
|MAR-01 P2|增强展开七预览与答案，两章间后退前进再刷，脚本开 8/8 越过标题，重选恢复。|工具页面席两版四宽双态测即刷与稳定刷新，标题和焦点一致。历史禁脚本即刷 5/6 本轮 6/6，保留时序观察。|
|MAR-02 P2|回页首目录再选章，窄屏后退 12/12 回页首。前进或新开深链恢复。|工具页面席分别从目录和直接锚点回退，查历史、可见标题和焦点。|
|MAR-03 P2|A 案 1/4 改宽，焦点出屏，Tab 正反向可找回。|页面与 MAR 工作台席两版三案复测 320↔1440、200%，重排可见且不抢滚动。|
|MBI-04、MAR-04 P3|首表横滑提示弱，可能漏末列。320 宽键盘分别可达 607、915 px。|页面席补提示后隐藏滚动条核首尾与聚焦。|
|MBI-05、MAR-05 P3|全选少末 LF 分别 160/320、112/112，严格比对有差异。取下载原件。|源码预览席分测选区、按钮、默认及授写权限、末行和下载字节。|
|MBI-06、MAR-06 P3|图窗通名，来源辨识困难，切原图配正文。|两仓作者及工具席补图名、来源后重看窄屏和脚本两态。|
|MBI-07 P3|工作台色值直写，维护易漂移。当前主操作 9.59:1、焦点 7.22:1。|MBI 工作台与页面席对齐令牌后逐状态复测对比度。|

## MBI 生产准入的失效点

按[单课契约](../README.md)、[领域门禁](../domain.md)、[记录契约](../records.md)、[主控手册](../controller.md)核对现行能力。D06/D07 七态只是评估口径，各仓独立持久化。唯一主控核权派工和决策，执行、整改、复审均用全新独立身份，同版双审互盲分封。候选、构建、页面、运行、学习进度分开，禁止迁移历史批准。

|最早阶段|当前冲突、恢复责任与放行依据|
|---|---|
|S1|preflight 与主控先核主线、授权、已有运行、前置与冲突。[select](../../../scripts/course_domain.py) 只处理 content/preview，按 32 周 A→B→C、catalog、发布文件和进度行，前课按内容目标查，next 另看目标完成度。表中 Content Ready 要与 Source v1 顶层 content-ready 一致，预览还看 Verified。不能据此证明实际交接。主线、规则、先修或事实基线变动回此。|
|S2|研究与设计席核 [K01](../../../knowledge-map.md)、01A 入口 504 与提交前后两时间线、终态后重发前独立主库首读、实验条件。01A 冻结 S8 仅预览，L1、无 L2、未跑 L3。01B 须交诊断卡、反证及复位条件供 01C 比较重试预算与副作用，接 K02、K05。缺依据重做研究设计。|
|S3|作者冻结 Draft。[candidate_files/status_bytes](../../../scripts/course_domain.py)、[freeze/packet](../../../scripts/course.py) 仍依赖 lesson-source.json、sources.json、review.md、旧 answers/handout 绑定、拓扑及 labs。原生正文不含这些管理契约。状态投影、来源凭据、K 与证据级别须独立核证并关联冻结版本，不能补造元数据。正文、图、附件、来源或绑定变更重冻，旧下游失效。|
|S4|教学、技术席按 [T01–T14](../../../lesson-spec.md) 分工核同一候选的内容项。T07、T10、T11 等先核语义、绑定与静态路径，实际操作及 T12 验收留到 S7。独读讲义与遮答、逐链打开原件，技术席复核版本、分支、窗口与业务账。缺席、污染或错版重派。两报告有效、确定性检查通过且无开放 P0/P1 才可 Reviewed。|
|S5|content-fix 修源，新两席复核完整快照。双通过、P2 已处置且专业门禁及必要复审通过才可 Content Ready。生产 P2 必须尝试修复，残留须留尝试、影响和未触硬门禁依据。专项恢复不可抵扣。|
|S6|构建席按 build_inputs/build_commands 仍需旧元数据、模板、根 npm、LDS ZIP 和锁，双建单页及隔离回归。新配方未接生产，buildId 不替代 pageId。仅工具、环境、锁、模板变化或产物异常，确认内容依据有效后重做 S6–8。成功仅 Built。|
|S7|功能、视觉席对同一 Built 实物独立验。按[渲染契约](../../markdown-render-contract.md) C07/C08、T12、[适用 D01–10](../../../design.md)全验。纯呈现退 page-fix 至 S6，绑定或候选错退内容环。仅浏览器或证据变化从受影响审查重做。双通过、无未结 P0/P1、P2 处置和全部门禁通过才 Verified。|
|S8|delivery 独立复算。仅内容目标止于 Content Ready，明记 S6/S7、T12 及仅页面可验的子项均未执行。页面 Verified 后按授权交付留回执才拟记 Delivered，当前预览不补记。发布请求现应阻断。未来另批后正式 HTML 与根索引同事务，release-check 回读字节、标题、路径与计数一致才 Published。目标改变重核受影响项。|

**专业证据的限度。** 01B 工作台三盲案为 L1，甲回滚、乙提交、丙早读仍未知。L2 按批次、请求与尝试复算，B1 七发五组不全，补采不回填、未发不算失败。B2 十发，首次 504 后 before 回滚首读 0/0 重发才建 4 号，after 提交首读 1/1 重发仍 5 号。第二次另核 15 秒补采，两批独立 4+5 单，禁由末账推首次归属。L3 只读历史实测。MAR 专业席另在 R0 `78be98ad4375` 跑 Go test、race、vet，核第二轮 U/P/T、c1 配对、错号和半组。Scripted 推演不替代 Driver。Gate A 工程事实、L01 教学资格独审、正式先修与 Gate B 分列，manifest.units 空，next 仍为 L01，不推进 R1。

**T12 缺口。** 增强独立 UTF-8 单页虽有内嵌资源、短屏、断点、减动与字号记录，目录版仅作兼容。Plain 无默认遮答与讲义折叠，增强讲义占目录，竖线目录、紧凑控件、跨宽焦点及图注仍须对照旧模板。完整 Chromium 双席离线、原生 200%、键盘、无脚本、smoke-markdown 和 test-markdown-geometry 正负例、快慢往返逐帧目录横移及正文中心偏差各 ≤1 CSS px、LDS 与旧课回归均需独立证据。不能以公共矩阵替签。

**恢复顺序。** 主控先停写，对未决外部事务只读对账，结果不明即阻断。确认持锁者停止、无在途效果，再核同版 run、两 schema、启动凭证、报告与摘要，按最早失效点恢复。内容和页面预算各默认三轮，恢复不清零。旧版记录保留，回 S1–3 重核重冻。专项重跑另开 UUID。正式目录仍为 [0/96](../../../content/STATUS.md)，不恢复调度。

## 本次复核与未验项

用 git rev-list、diff、ls-tree、show 核第一父、完整树含 ZIP、送审头和固定来源。复算发行五件和包内文件。按授权交接核 04 两补充、05 报告清单、06 主控与两仓封条及五岗报告摘要。按索引 groups → runs 读取 05 原件和 06 流式归档。32 个不同 UUIDv4 各核 handoff.json 与所列 35 件，核 source、product 共四轮 432 件产物、003/004 原流、stage、peer 等值与保护前后值。外部键 MBI 5、MAR 17，均无差分。抽查 cards、nav1、axes、故障日志。功能首轮离线标记无效改用 movement2 与 nav2/3，下载与复制以重测轨迹为准。

按 C06 规范 JSON 和 UTF-8 路径排序的路径、长度、SHA-256 清单，连 candidate.v1 重算 inputDigest。新候选取此值，历史身份另核。用 build.v1、candidateId、inputDigest、mode、render、三锁、适配器与 runtime 重算各组 buildId。时间、运行路径及产物不入配方。证据缺失须停验。

安装、构建、页面、实验与回退结果来自历史独立岗位，本次未重跑。未证真机、其他引擎真课全矩阵、读屏、个人剪贴板、物理断网、真实磁盘耗尽或竞速、旧绝对路径 report、正式前版升降级。未查询个人设备、调度、平台删除或写权。仓外证据不随文公开。

# MBI 01B 隔离验收与回退记录

## 结论与边界

[总跟踪 #26](https://github.com/linko-zhao/modern-backend-infrastructure/issues/26) 的前置 [#31](https://github.com/linko-zhao/modern-backend-infrastructure/issues/31) 已验收关闭。本次仅核 [M1-06 #32](https://github.com/linko-zhao/modern-backend-infrastructure/issues/32)。**建议有条件接受隔离样本。** 五岗在各自范围内未见未结 P0/P1。三项 P2 可当次恢复，四项 P3 已登记。下列处置不代表缺陷已修。

legacy 仍为默认。01B 是 W01 的 K01 取证样本。保留 32 周 A/B/C、K 映射、实验拓扑和进度。[01A](../../acceptance/01A/README.md) 已 Verified、冻结未发布，published-lessons 为空，正式发布 0/96。未签 01B 生产 T12、S7、发布、切换或 M2 准入。

## 样本与证据入口

- 基线为 main `eb82dfd38bfc6af615880a6a0d3dcc0f1ab9a9ce7c7a61fe72dc6bd15376c2f9`。按[接入契约](integration-contract.md)、[公共矩阵](verification-matrix.md)、[领域边界](domain-boundaries.md)、[正式作者规范 1.0](../../../tools/learning-toolkit/authoring/learning-toolkit-authoring-1.0.md)核对。只读 [Draft #25](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) 的[固定头记录](https://github.com/linko-zhao/modern-backend-infrastructure/blob/0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137/docs/acceptance/01B/toolkit-38.md)与[取档树](https://github.com/linko-zhao/modern-backend-infrastructure/tree/d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b/content/01B)。
- [本轮索引](acceptance.json) 给出 candidateId、inputDigest、四个 buildId 和[原索引](reproduction.json)摘要。功能和视觉取 M1-05 各组首轮 sampleRunId 的搬移副本，专业岗另取各组复跑。增强单页主入口 `product/lesson.html` 的 SHA-256 为 `c423915f700b3e608c4da87c9f331485f07b4ccf61630b656ba26d8dd80b50d9`。目录从 `product/lesson/index.html` 进入。
- 仓内仅新增本文与本轮索引。原件按[05 交接说明](reproduction.md)回读。本轮索引的 runs 是新构建，reports 用相对路径和 SHA-256 固定五份独立签署报告，按共同方法和 MBI 段核对。下文证据路径相对私下交接根，各岗文件清单与原始记录留在仓外。

## 四组合复跑

每组独立两次。8 次 check、8 次 build、8 次外层执行、8 次原位 verify 均退出 0，无 CLI 诊断或失败根记录。各轮 77 件、3,314,905 字节。下表列本轮 runId 前八位，完整值及交接摘要见本轮索引。

|组合|每轮件数|每轮字节|首跑|复跑|
|---|---:|---:|---|---|
|Plain single|1|409,723|`8a842bb1`|`39a94f41`|
|Plain directory|37|503,069|`5ca142d7`|`2ee4d93f`|
|Enhanced single|1|1,154,316|`582c27b0`|`c4a8b049`|
|Enhanced directory|38|1,247,797|`f22a9b96`|`3bc28ca9`|

按[安装说明](../../../tools/learning-toolkit/README.md)和[证据契约](evidence.md)准备隔离检出、锁定缓存、空 HOME、非 root 沙箱浏览器、独占运行根和失败根。每组设 `mode=single` 或 `mode=directory`，Plain 用 `opts=()`，Enhanced 用 `opts=(--enhanced)`。每次 build 前后由主控核远端和保护项，独立保存交接摘要。以下 first、second 分别取前一条 build 输出的 UUID。失败保留原流，即刻停验。

```bash
python3 -B scripts/toolkit_evidence.py build --mode "$mode" "${opts[@]}"
python3 -B scripts/toolkit_evidence.py verify --run "$first"
python3 -B scripts/toolkit_evidence.py build --mode "$mode" "${opts[@]}" --peer "$first"
python3 -B scripts/toolkit_evidence.py verify --run "$second"
```

查 `mbi/calls/<形态>-<plain或enhanced>-<1或2>/` 的命令、时间、两路流、退出码和 handoff.sha256，保护记录在 `mbi/<同标签>/{before,after}/`。按 `mbi/seal.sha256` 验封存包和回执，按 UUID 定位运行。复算 handoff.json 和 control、evidence 下 35 件，含 environment、inputs、check、build、outputs、reproducibility、protected-paths 及 commands/001–004 原始流。汇总复核脚本、两路流、退出码及统计在 `mbiimpl/mbiimpl5/`。

## V01–V16 逐项复核

|项|复核结果与证据|
|---|---|
|V01 发行|重核[发行锁](../../../tools/learning-toolkit/toolkit.lock.json)中 v1.0.0 正式与构建提交同树、SHA256SUMS 自身及另四件、包内 31 件。规范虽同名 1.0，旧摘要 7ee0b18f… 不能代用。正式副本、独立件及包内一致，摘要 a46230ed…，差异见[许可与规范复核](../../../tools/learning-toolkit/README.md)。|
|V02 安装|新副本 `npm ci --ignore-scripts --no-audit --no-fund --offline` 退出 0，三锁前后一致，实装及缓存归档 295 项。Python 3.12.14、Node 22.13.0、npm 10.9.2、CLI 1.0.0、LDS 0.3.0、Mermaid CLI 12.2.0、Puppeteer 25.19.0、Chrome 158.0.8127.88、Noto CJK。查 `mbi/install.out` 和各轮 environment。首装、搬移、隔离网络重装及无浏览器普通稿对照回查 [#28](https://github.com/linko-zhao/modern-backend-infrastructure/issues/28) 的 fresh、offline、exact 与样图记录。|
|V03 输入|两提交模式、路径、原始字节和 inputs.sha256 一致，33/33 件共 177,820 字节，每轮前后相同。历史 42 件另含研究、实验说明和 labs 七件，分算两种身份。增删改和逃逸负例回查 [#30](https://github.com/linko-zhao/modern-backend-infrastructure/issues/30) 夹具，本次 fault/mbi-fault01/cases.err 另验 test_negative、test_paths 和冻结删件。|
|V04 普通|两形态均省略 --render。正文、讲义、题面、步骤、参考答案与样卡齐备。回读 05 的 fixture.stdout 和 fixtures/inventory.json，无配置和旁置坏配置的 check/build 均为 0，同形态字节一致。|
|V05 增强|两形态显式传 --render source/render.json。讲义、答案、源码与证据三章默认收起，20 预览与 1 工作台绑定唯一。05 同链冲突夹具 check/build 均为 1，BINDING_CONFLICT，无产物。|
|V06 形态|单页自含。目录保留相对资源及 .learning-toolkit.json，内外清单相符。四版正文、两图、目录及下载顺序按 V08–13 交叉核对。|
|V07 一致|复算配方，组内 buildId 稳定，八个新 UUID 互异。首轮等待复跑，第二轮 peer 指首轮，equal 为 true、无差分。build 原始绝对位置指向各自 stage。提升后对同组 05 首轮全路径、长度、字节及 SHA-256，双轮各 77/77 一致。|
|V08 搬移|单页改名、目录整体移到中文空格路径，复核 77 件。HeadlessChrome 158.0.8127.88 经 `file://` 直开，CDP 离线并拦非本地请求。mbifun/movement2 四组 × 320、390、768、1440 × 脚本开关共 32 格，未见外联、页面或控制台错误。|
|V09 降级|每格核 214 处文字和 2 图。禁脚本仍能展开、答题、查卡和下载。mbifun/fallback1 的动态构造受阻 8 格、单实例失败 8 格均局部提示，后者两正常实例可分别停在 1/4、0/4。|
|V10 导航|Tab、Enter、Esc 单独测试，另以 DOM click 逐项激活目录及正文链接。每格 29+4 次，共 1,056 次。另测立即与稳定刷新、历史、深链。禁脚本原生焦点常在 BODY。增强历史仍有 MBI-01。|
|V11 图示|流程图 viewBox 535.7×895.4，自然 536×895，原始实显 536×895.891，等比取整差小于 1 px。时序图 880×1359。320 宽双轴分别到 (242,367)、(586,830) 再归零。适屏无截断，开脚本 64 次关闭后焦点与阅读位置均恢复。禁脚本看静态图与邻文。查 visual/detail。|
|V12 附件|mbifun/dl3a、dl3b 每链接新空目录，鼠标命中点击。建议名、落盘原名、长度、字节和 SHA-256 对原件 29×32＝928/928，共 3,809,280 字节。目录资源副本另核 464/464。|
|V13 源码与工作台|mbifun/code2 的正文 256 段、预览 320 段，行号未混入。544 多色，Dockerfile、go.mod 共 32 段按文本保底。见 MBI-05。work2 全量 96 轮及 8 条键盘路径见下。|
|V14 滚动|Chrome for Testing 同版，visual/cells.tsv 按实际 CSS 宽各 32 格常规和原生 200%，每次开页重设并读回倍率 2、DPR 2、视口缩放 1。展开后往返 5,780 个位置、局部横滚 1,184 次。整页横溢、吸附目录横移及正文中心偏差均为 0。长目录、跨宽与横滑另列。|
|V15 错误|fault/mbi-fault01 的 64 项合并测试及附加场景通过。逐次比 77 件旧预览哨兵，231 组前后核对及终检一致。|
|V16 许可及恢复|查 rollback/mbi-rollbackl1 的实装记录，对照 LICENSE、LDS 八资源及锁、NOTICE 与素材。四组入口第 7–46 行保留 MIT 注释 1,657 字节，摘要 b502d260…，含 Mermaid、Pele、Mermaid CLI、Shiki 及主题署名。未见需另加可见署名的素材。授权仅限指定课程用途，未分发依赖、字体或浏览器。首课回退见下。|

## 专业门禁

对照[单课 T01–T14](../../../lesson-spec.md#11-交付验收清单)与[设计 D01–D10](../../../design.md#9-视觉交互验收清单对应教学-t12)，逐项定位见 pro、mbifun、visual 报告。

- **T01–05、T09、D05、D10。** 一问三目标贯穿七段，预计约 50 分钟。沿 01A 的提交前后两条历史，系统图分实线部署和虚线背景，时序图分回滚与提交。关键在终态后、同键重发前独立查主。K01 无前置，01C 留给重试预算和副作用，接 K02 排队、K05 持久化。独立读有连接和节奏成本，末账丢首次归属。
- **T06。** 固定头 research.md 对 EN1、GO1、MY1–3。pro/up2.log 核 23 份原件、31 段定位，manual.log 核四页手册。查 Envoy 1.39.0/1.40.2 超时字段。入口实配 600 ms、无代理重试。Go 1.27.4 的 WithoutCancel 分离请求取消与 5 秒事务，驱动 1.10.1 分发送和读确认，MySQL 9.7.4.1 核提交与 ReadView 边界。上游测试仅读断言。labs/week-01 七件对 snippets 字节相同，同一事务写订单与 outbox，重复键先回滚再比意图。audit.sql 查末账，observe.py 补采。
- **T07、D06、D09，L1。** 三案先列故障，再分别留空、选未知、未提交、已提交，经客户端→入口→Go→主库四步。甲回滚、0/0，未提交。乙提交、1/1，订单 42。丙仅 commit_called 与早读 0/0，未知。8 个增强开脚本格 × 3 案 × 4 预测，结论与依据分判。退步保预测清判断，换案清状态，复位保案清预测，折叠改宽保步骤。无自动播放或自由参数。静态路径用 attachments/card.md 核教师样卡、补证及停止条件。
- **T08、T13，L2。** 按 pro/cards.log、B1-*.json、B2-*.json 以批次、run_id、request_id、attempt 对齐，核窗口、原始账表及补采。17 发均 curl 退出 0、每次 upstream_attempts 为 1，排除健康检查。两批独立空卷共 4+5＝9 单与 9 事件，分批核意图、版本、payload，不按订单号跨批合并。L3 仅引用固定头 experiment.md 的历史授权隔离实测、清理和复位，本轮未跑实机。

|批次|实发与原窗口|诊断与反证|
|---|---|---|
|B1|7 发含 5 次 200、2 次 504。normal、after 缺第二次入口和读，before、conflict、recover 缺首次入口和读且未重发。|五组均不完整。另查 r1-envoy.txt、r1-additional.txt 与 r1-ledger.tsv，补读不回填，未发不计失败，缺失不填零。|
|B2|10 发含 7 次 200、2 次 504、1 次 409。五次首读在原 8 秒轮询策略内，五次重发另核 supplement["2"] 的 15 秒补采。|首次均 504 的 before 见 rollback_ok、首读 0/0，重发才建 4 号。after 见 commit_ok、首读 1/1 已有 5 号，重发 duplicate_read 仍 5 号。normal 复读 1 号，异载 409 保留 7 号数量 1，recover 新键复读 9 号。|

若终态与窗口读相冲，停发、保留日志并查实例、键与快照，未解记未知。无法据 504、跨机时差或末账推断提交。

- **T10–11、D07。** 正文与讲义可独读，机制、异常、迁移试答见 pro/predictions.md。增强讲义占目录项，Plain 分章直列，缺默认折叠与遮答。保留旧模板门禁差异。
- **T12、D01–04、D08。** 增强单页另测含短屏和断点两侧的 24 档，减少动效下快慢双向 5,476 帧，浏览器默认字号调至 32 px 后四宽再测 1,202 帧。正文对比 10.78:1，抽测文字最低 5.17:1，焦点 6.41:1。37 个令牌对固定 LDS 表。实际为竖线目录、窄屏页首折叠。未签旧模板控件、全套 LDS 或 V2.1 回归。**T14** 仅核样本身份、交接和保护。

## 故障与首课恢复

1. 只在独立副本运行。查 fault/mbi-fault01 的 trace.jsonl、cases.err、focus.json 和 raw.tar.gz。损坏 tgz 的核验退出 1，doctor 返回 adapter 2，未调 CLI。冻结删件返回 adapter 2。完整夹具引用缺件由真实 check 报 MISSING_RESOURCE、toolkit 1，跳过 build。缺浏览器预检 2，普通对照 0。
2. 拒写日志或产物的提升报 errno 13、adapter 2。后者 check/build 已为 0，保留 stage，无 product。另核坏参数、越界与链接、同目标持锁再入、保护漂移。模拟启动失败与信号保留异常和空原码，证据写满或中断报 evidence 2，列明缺件。停写核最后完整预览、持锁者与失败根，按归属修复后新 UUID 重验，禁止半成品续用或静默降级。
3. 显式停用新路。按[原步骤](../../acceptance/01A/README.md)与[冻结清单](../../acceptance/01A/baseline.json)核源、构建、候选和页面身份、锁与 ZIP。校验分卷，空目录先解 0.2.0 两卷再覆盖 v030 五卷，恢复 2,089 件，核 run.json、预览与交付报告。固定 buildCommit 副本验 vendor、npm ci、build-lesson.mjs、validate-lesson.py 和 cmp 均成功。178,588 字节，SHA-256 `4d9b9b8cb7d4b4f67ca78bf3f952231ab60b69282bef2bfecff39670ec60a9b8`。
4. 查 rollback/mbi-rollbackb1 和 mbi-rollbackp1/trace.jsonl。冻结页搬移后 1440×960、开脚本、断网直开，八章片段与焦点一致，讲义、答案、源码、两图与五案共 24 个 L1 状态可用。原生 01B 不能据此转交旧 Builder。

## 缺陷处置与复验

以下仅在隔离样本内接受，全部保留未修。若学习被阻断、数据丢失或无法恢复，立即停验并升级。整改后对新构建重验，保留原页和初测。

|编号|复现、影响与已测恢复|责任与复验|
|---|---|---|
|MBI-01 P2|F01 按固定头 reviews/history.md、functional.md。在 320×640 与 1440 宽分别每步等 350、1,250 ms，依次点三道验收题、讲义、源码，后退、前进、刷新、重选源码、再后退、重选讲义，并另开两个深链。mbifun/nav1 无额外 Tab 时首次前进移焦与刷新正常。再后退 Plain 8/8 正常，增强 8/8 错位，片段指讲义、焦点仍在源码，320 标题顶距 −4,149.25 px。movement2 键盘复核增强 16 格均错位，含禁脚本。重选讲义或新开深链可当次恢复。|Toolkit 与 LDS 导航维护人复测原序列、双形态与两脚本态，要求标题可见、片段匹配、脚本移焦正确。另测逐步 Tab 后不抢焦，普通版前进焦点可能仍在运行清单。|
|MBI-02 P2|visual/axes 展开两种单页长章，1200/1440/1600 宽滚到 33%、57%、78%、页尾，后两处高亮出界。目录内滚 785/532/532 px 可找回，正文不动。原生 200% 四版 1200/1440 亦复现。|Toolkit 页面维护人复测收展、主动滚动与缩放，要求活动项可见且正文和焦点不跳。|
|MBI-03 P2|两增强形态在甲案预测未提交，到 1/4，320×640→1440×850 等 1,250 ms。下一步顶距从 426.91 到 −2,913.48 px，缩回后为 3,742.91 px。焦点对象与步骤仍在，Tab 到复位再反向 Tab 可找回。见 visual/axes/actions.ndjson。|Toolkit 页面与 MBI 工作台维护人复测三案、字号、缩放及双向 Tab，原可见焦点重排后应可见。|
|MBI-04 P3|隐藏滚动条时首表横滑提示弱。320 宽可用 284、内容 891，八次键盘均到 607，末列可读。|Toolkit 页面维护人补提示，按 visual/detail 重看首尾。|
|MBI-05 P3|预览整段选区 160/320 省末尾一个 LF。隔离剪贴板 576/576 与选区相同。真实拖首行后 Ctrl+C 32/32 无行号。需保真可用复制按钮，288/288 对 DOM 原文一致，或直接下载。|Toolkit 源码预览维护人按 mbifun/code2 与 gestures1 重测含末行换行原件、选区、按钮及下载。|
|MBI-06 P3|两图窗均名「Mermaid 图示」，图注为空，窄屏适屏字小。可切原始尺寸，关闭后回读相邻图例。|MBI 内容与 Toolkit 维护人补区分图名和来源，复测脚本两态。|
|MBI-07 P3|工作台颜色直接写值，偏离公共令牌管理。主操作 9.59:1，焦点 7.22:1，边界 4.48:1 用于非文字。|MBI 工作台与页面维护人统一样式后按 visual/contrast 复测各状态对比度。|

**初败与复测。** 以下保留完整原流，只改仓外取证方法。

- mbifun/nav1 已拦外联但在线标记仍真，movement1 禁脚本等帧超时，movement2 明确离线并分路测坐标。downloads1 误删末换行、download2 快速点击漏事件中断、code1 连续复制失败、work1 组合键写法无效。改真实鼠标分次命中、逐段独立复制、分键按放，dl3a/b、code2、work2 全量重测。
- visual/readme.md 保留浏览器策略、缩放重置和取样预检。grid21 普通单页 320 宽 200% 首测早于目录收起，文档高从 39,126 变 37,821。retest 等字体、图片与五帧后重测四组，普通单页实到 37,181 后回顶。颜色解析见 contrast0 与 contrast。
- pro 的 Envoy 双标签键冲突和下载批次误定位经 up2、download2 重核。rollback/provenance 误要求 SYS 跨版本全文一致，provenance2 核各固定版及引用 34–62 行一致。mbiimpl/mbiimpl3 误把 214 处文字当作含图总数，mbiimpl4 分列 214+2 后复核通过。

## 保护与未测

各轮 03、04 核隔离检出 37,122 项，36 个监看路径中 7 个缺席。主控另核工作树 764 项、5 类外部见证。前后 HEAD、引用、索引、状态、忽略项、链接和空目录一致，changes 与 entryDiff 均空。远端 main、候选草稿与头、取档与记录树、归档和冻结引用均未变。指定 Cloud 预览仍缺席。 按方案 C 核历史个人任务退役决定，未查调度、平台删除、写权或个人设备。未改候选、首课、依赖、课程序列或生产入口。

桌面模拟视口，未验真机、其他引擎、读屏器、个人系统剪贴板或物理断网。12 条主动外链的来源另行核对。未做真实磁盘耗尽、断电或多进程竞速，未重放依赖原绝对路径的旧 report、旧课全部 S7 或正式前版 Toolkit 升降级。未测实机 L3、并发、性能、复制、消费及崩溃恢复。

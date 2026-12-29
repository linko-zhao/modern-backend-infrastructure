# MBI 专业边界与恢复点

[M1-01 #27](https://github.com/linko-zhao/modern-backend-infrastructure/issues/27) 只冻结设计，尚未接入，legacy 默认，无切换授权。下述演练、命令和复验均属后续 Issue 待前置验收并获授权的计划。本轮不选课、不改候选、不运行实验、不签验或发布。以[总跟踪 #26](https://github.com/linko-zhao/modern-backend-infrastructure/issues/26)为界，配合[公共契约](integration-contract.md)和[验证矩阵](verification-matrix.md)使用。

## 主线和交接

设计基线为 origin/main `3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd`。按 [AGENT.md](../../../AGENT.md)、[课程入口](../../../README.md)、[内容进度](../../../content/STATUS.md)与[根目录](../../../index.html)分开核实。course-catalog 描述 32 周 96 课，published-lessons 为 `{}`，发布 0/96。W01 01A 内容 1.0.0 Content Ready，LDS 0.3.0 Built、Verified，S8 完成离线预览，Frozen、未发布。L1 教学推演，L2 未取得，L3 未执行。归档的 4/96、旧地址跳转、V2 样板和 Draft #25 都不计入当前发布。

[生产契约](../README.md)与[领域规则](../domain.md)要求先恢复同一运行，按[总规格](../../../curriculum-spec.md)、[路线](../../../curriculum-roadmap.md)、[知识地图](../../../knowledge-map.md)核对实际交接。A 建机制、提出预测与反例，B 对照原始证据交诊断卡和复位依据，C 比较取舍、交迁移理由与口述。W01 的 K01 无前置 K，仍须查 01A 对入口超时、提交前后两条时间线、首次独立读窗口和实验条件的交接。01B 的证据才可供未来 01C 讨论重试预算与副作用。衔接 W02/K02 排队、W05/K05 持久化，K01 在 W04、W13、W20、W30 回访。专项样本无需据此取得生产选课资格。

## 现行耦合及 M2 待决事项

以下为只读冲突登记。约束来自[渲染契约](../../markdown-render-contract.md)、[记录契约](../records.md)、[主控手册](../controller.md)、[角色提示](../prompts.md)和[本仓 CLI 说明](../mbi-cli.md)。现行渲染 C01–C08 与接入 C01–C08 各自编号，设计决策 D 与页面 D 也须分列。

|位置|当前要求及冲突|M2 获批后才能处理的方向|
|---|---|---|
|[course_domain.py](../../../scripts/course_domain.py) 的 select|只收 content/preview，核授权基线、课序、catalog、正式文件和进度表。未发布课按 Content Ready 行、候选文件与顶层 content-ready 判内容完成，预览还看 Verified。next 跳过已达标课，前课按内容目标查。脚本不证明实际交接|S1 从独立状态和验收证据复核授权、前置及 01A 交接，保留旧表只读核对；冲突停办|
|candidate_files、status_bytes 与 [course.py](../../../scripts/course.py) 的 freeze、packet|Source v1 的 lesson-source.json 含课号课型、目标、先修、章节、资源、验收和 extensions.mbi 的 knowledge_nodes、evidence_levels。要求 sources.json、非空 review.md、contract 1.0 的 answers/handout 绑定、order-topology 和声明资源（可含 labs）。Draft 冻结含完整元数据和来源，review.md 隔离于盲审。仅顶层 status 可按 draft、reviewed、content-ready 投影，核其余字节与原 sourceCommit|S2–S5 分离原生资源、独立来源与证据索引、决策和状态。保留 K、来源与实验核验，不给原生输入补造 Source v1，不把审批写入正文或配置。内容或绑定变更重新冻结双审，专业依据变更单独失效复审|
|build_inputs、build_commands 与 [course_engine.py](../../../scripts/course_engine.py) 的 build|构建需 content-ready，另读实际元数据和 review.md，锁脚本、模板、设计、回归夹具、根 npm、独立 LDS ZIP 和 vendor lock。校验后双建 preview.html/repeat.html，复核命令、环境、输入、日志与字节，pageId 绑定候选及页面。旧 Builder 有代码角色、五类绑定、mbi.order-replay 和 sectionShell 适配|S6 显式分路，保存旧 pageId，另审新身份及四组合交接；禁止将 Toolkit 输出补丁成旧 DOM，禁套用旧绑定、Profile 或 V2 正式入口|
|required_checks、browser、report 与 [运行结构](../run.schema.json)、[审查结构](../review.schema.json)|S7 依赖单文件、旧 smoke、几何断言、截图及 T12。现行 S8 预览完成不另写 Delivered，Markdown 发布请求阻断|S7 逐项评估等价探针及旧模板独有断言。S8 单列交接、发布和回读，统一七态语义、主控决策、独立岗位与恢复，按仓持久化，不迁移历史|

M2 评估还须对照现行双审条件。同一冻结候选的教学、技术两席报告均有效，适用确定性内容检查通过且无开放 P0/P1，方可记 Reviewed。Content Ready 另需双席通过、P2 处置、专业门禁及必要复审通过。Verified 要求同一 Built 实物的功能与视觉两席均通过、无开放 P0/P1、P2 已处置，且现行渲染 C07、C08、T12、适用 D 和全部 S7 专业门禁通过。双审同快照互盲，分席封存后汇合，缺证、污染或版本错配不得放行。重建后由新席完整复验。专项 M1 结果不直接触发这些迁移。

根 [package.json](../../../package.json) 要求 Node ≥22，[package-lock.json](../../../package-lock.json) v3 固定 markdown-it 15.0.3 和 saxes 6.0.0。旧模板测试可能触碰临时正式路径，现行 `_regress` 用一次性副本隔离。保留模板、Markdown、索引、设计令牌与页面回归责任。旧链测试、Toolkit 公共验证和真实课专业审查分别留证，不得相互抵扣。

## 01B 只读样本

[历史 Draft #25](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) 的[固定头记录](https://github.com/linko-zhao/modern-backend-infrastructure/blob/0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137/docs/acceptance/01B/toolkit-38.md)与取档提交分开。以下为 #30、#31 的取证方法。

1. 固定头 `0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137`。从其 `docs/acceptance/01B/` 单独回读 toolkit-38.md、inputs.sha256、candidate.json、research.md、experiment.md 和 reviews/。历史 candidateId `bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9` 对应 42 件教学快照，含 33 件转换输入、两份研究与实验说明及七件 labs 原件。历史身份与试产审批原样保留。
2. 从 `d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b` 只读取 `content/01B/`。按 Git 树列全路径，逐件从两提交读取 blob，对照模式、路径、长度、SHA-256 和清单，拒绝重复、越界、增缺或篡改。清单路径含前缀，在取档顶层校验，确认 33/33 后映射为仓外 source/ 内相对路径。头变化另报，不自动换样。
3. 输入为 content.md、render.json、attachments/ 两件、evidence/ 含 round1 共 19 件、snippets/ 八件、workbench/ 两件。正文链接的原始记录保留。不得带入审查和管理文件。按 C06 保留历史 candidateId，另算 33 件的 inputDigest，按 V04–07 对同一冻结集四组各独立两轮。正式上游 77 件仅作复现参照。旧试产页面、外部运行记录和历史批准均不代表本仓复验。

## #32 独立专业验收设计

按[单课契约 §11](../../../lesson-spec.md#11-交付验收清单)及[设计清单](../../../design.md#9-视觉交互验收清单对应教学-t12)逐项登记定位、实际证据、适用性和缺口。各席对同一版本独立出证，构建者不签验。以下预期来自固定记录，未在本轮实测。

|岗位与门禁|动作及判据|证据及失败责任|
|---|---|---|
|教学 T01–05、07、09–11、13|核工程问题、目标、七段职责、K01、系统图和时序图、实现分支与反证。分别独读正文和讲义，遮答完成机制、异常、迁移三题与诊断卡|交章节对照、预测和试答。静态路径断裂或答案缺失退内容复审|
|技术 T03、05–09、13–14|逐一打开正文、讲义、答案的链接、锚点和原件，查来源、授权、配置、业务不变量和两批证据，复算下表|交主张到原件映射及逐尝试表；来源或结果冲突保留未知，阻断相关结论|
|功能 T01–14、适用 D03–04、06–10|复核四组合教学保真、目录、29 个下载入口、增强的 20 个预览、折叠、三案和 F01，查断网、禁脚本及动态执行受阻|交操作、控制台、下载字节和复现记录；分别退内容、绑定或工具维护人|
|视觉 T12、适用 D01–08、10|实看层级、色值、对比度、焦点、局部滚动、图例、证据标签及重排前后状态|交逐格截图和实测值；差异列受影响条款和复验条件，不改成品|
|独立交付复核 T14 和全部适用项|回读原始报告、缺陷处置、产物位置与保护差分|缺证、错版或范围漂移即停，#33 只评估准入|

### 实验取证与 L2 复算

按[研究索引](../../../research-sources.md) EN1、GO1、MY1–3 回查固定头 research.md 的 tag、提交、源码路径、符号、条件和测试断言。核 Envoy v1.40.2 Router 与 v1.39.0 超时字段、Go 1.27.4 database/sql、驱动 v1.10.1 和 MySQL 9.7.4.1 事务边界。分别记录阅读和执行。将 snippets/ 中 Dockerfile、compose.yaml、envoy.yaml、go.mod、main.go、run.py、schema.sql 与基线 labs/week-01 同名 Git 原件逐字节核对。audit.sql、observe.py 分列用途。查 manifest、镜像 ID、实际配置、失败记录、空卷与清理证据，不能由源码版本推断实装。

课程历史 L3 仅引用 experiment.md 所记授权隔离、合成数据、基线、故障、对照、恢复和销毁。#32 只做可追溯原件的 L2 离线复算，不重跑实机。按批次、run_id、request_id、attempt 关联客户端、Envoy、Go 和独立主库读，区分 curl 退出、HTTP、client_attempt 与 upstream_attempts。核 API 终态后、重发前的新会话读取，分列订单数/关联 outbox 数与订单号。不得用跨机时差、504、取消、过早空读或末账倒推提交。核对窗口、单位、失败、缺失、补采和分母。两批独立空卷共 7+10=17 次业务实发，排除健康检查，共 4+5=9 单，不能跨批按订单号合并。

|取证入口|预期及反证|
|---|---|
|B1 evidence/round1/ 的五份 r1-场景 JSON、r1-envoy.txt、r1-additional.txt、r1-ledger.tsv|原脚本五组均不完整，normal、after 缺第二次入口与读，before、conflict、recover 缺第一次入口与读且未发第二次。七次中 5 次 200、2 次 504。后补不填回原窗口，未发不计失败响应，缺失不填零，不断言日志晚到根因|
|B2 evidence/ 下五份场景 JSON、observe.py、ledger.tsv|五次首尝试在原窗口完成，五次第二尝试另查 supplement["2"]，区分原 8 秒预算和追加 15 秒只读轮询。7 次 200、2 次 504、1 次 409。核订单与 outbox 同事务、意图、数量、event_id、版本与 payload|
|before 与 after|首次均 504。before 见 rollback_ok，独立首读 0/0，重试才创建 4 号；after 见 commit_ok，独立首读 1/1 已有 5 号，重试 duplicate_read 仍为 5。反序、无终态、读错实例或多写均不得认定符合|
|normal、conflict、recover|基线同键复读 1 号，异载 409 保留 7 号数量 1，新键恢复读回 9 号。仅支持该拓扑正确性，不外推性能、提交确认丢失、复制或崩溃恢复|

### 工作台、页面与残留

- L1 仅为 attachments/cases.json 的三组模拟盲案。核故障条件先于预测，三案各试留空、未知、未提交、已提交，逐走客户端、入口、API、主库四步。甲回滚 0/0 未提交，乙已提交 1/1（42 号），丙只有 commit_called 和旁观早读 0/0，结论未知。分开核结论与依据、未预测与未知。回退保预测清判断，换案清状态，复位保案清预测，折叠和改宽不丢步骤。Plain、禁脚本或工作台失败仍可凭静态记录完成 attachments/card.md，对照教师样卡、补证、反例、停止条件和实机完成度。
- T12 以增强独立 UTF-8 单文件为主，核 CSS、JS、图和主流程数据内嵌。目录仅验兼容。V08–14 外按领域 S7 补宽屏、短屏、断点两侧、减少动效和字体放大。区分原生 200% 与字号。连续快慢双向跨图和工作台，逐帧记录吸附目录横移极差、正文中心偏差（各 ≤1 CSS px）、图与视口边界。两图验原始尺寸、适屏、双轴滚动和焦点返回。保留窄屏表格横滑 P3。Plain 的讲义与答案分章可读不直接证明 T10/T11 默认折叠；目录层级、旧模板控件、独立 LDS 探针和适用 D 差异交 M2 评估，严禁据公共通过签 T12。
- 按固定头 reviews/history.md 和 functional.md 复测 F01（历史 P2）。320×640 和 1440 宽，普通与增强单页先复原步骤再扩目录。依次点「三道验收题」「本课讲义」「源码与证据」，多章展开后后退到讲义、前进到源码、刷新、重选源码、再后退、重选讲义，两个深链另开新标签。每步等待 1250 ms，另用 350 ms 复测，留片段、展开状态、焦点、标题顶距、截图与 Tab 后落点。前进须移焦，刷新和后退须看到对应标题。历史曾焦点滞留、刷新错位；正式上游 64/64 和新开 8/8 不替代本仓判定。复发记录恢复办法（重选目录或新开同一深链仅当次恢复）、影响、负责人、修复或接受依据与复验；阻断学习则升级。无复现也保留原缺陷与新证据。

## 保护快照与 01A 恢复

每次动作前、结束或异常时按 C06 对同一范围重算。全仓递归仅排除根 .git，含未跟踪、忽略项及空目录。按类型保留路径与模式，普通文件记长度和摘要，链接只读链接文本、不跟随。另核 HEAD、引用、索引摘要与 Git 状态，不能只查已跟踪差分。

04 生成 watch，至少列出以下仓根相对路径（目录含子树），按实际存在情况计算 absent。缺席的敏感路径也要检查是否被创建。

- 内容、课序和状态包括 `content`、`content/01A`、`content/01B`、`content/STATUS.md`、`docs/acceptance`、`docs/acceptance/01A`、`docs/acceptance/01B`、`archive`、`labs`、`labs/week-01`、`index.html`、`lessons`、`previews`、`curriculum-spec.md`、`curriculum-roadmap.md`、`knowledge-map.md`、`lesson-spec.md`、`design.md`、`research-sources.md`。
- 指令、生产和依赖包括 `AGENT.md`、`README.md`、`docs/production`、`docs/markdown-render-contract.md`、`scripts`、`extensions`、`templates`、`samples`、`vendor/lds`、`package.json`、`package-lock.json`、`learning.yaml`、`.learning-toolkit`、`learning-toolkit.lock.json`、`toolkit`、`.github/workflows`。

03 重扫本地，04 独立重算并核对 index.html 两段 JSON、状态、拓扑及冻结记录。04 另按 C06 固定 external 各键和只读来源。archiveTree 对应取档根，recordTree 对应固定头的 01B 验收记录目录，candidatePR 取 #25 的 number、state、draft、head.sha、base.ref。oldPreview 在本次 Cloud 取证中仅保护当前工作区指定的仓外预览落点，排除个人设备。MBI 不新增学习进度字段。提交对象按原始文件字节、路径和 Git 模式核对，另对只读取档副本按 C06 计算树摘要。保留外部凭据，确无对象须证明缺席。Issue 获准新增文件另做范围审查，转换运行期间不允许仓内变化。差异或无法核证则停，保留现场交主控，不覆盖既有改动。

所有者已批准 M1-04 方案 C。契约合并后，本仓唯一历史个人任务「基础设施每日课程」正式退役，本次及后续 Toolkit 接入不再要求该任务的删除回执或持续调度查询。schedule 键仍必填，按[取证说明](evidence.md)核对静态退役决定，兼容原暂停和经独立核准的删除两条路径。历史暂停记录不能证明现状，退役也不证明平台已删除任务或撤销写权。[AGENT.md](../../../AGENT.md) 禁止恢复、修改或触发调度的约束继续有效，未来自动化另行授权。

#32 停用显式新路后，按[首课冻结入口](../../acceptance/01A/README.md)和[baseline.json](../../acceptance/01A/baseline.json)在隔离旧检出回读 sourceCommit、buildCommit、candidateId、pageId、正文、vendor 锁与 ZIP、交付报告和 v030 预览。按原说明在副本 npm ci，核 vendor，使用 scripts/build-lesson.mjs 从 content/01A/content.md 构建到全新仓外目录，运行 scripts/validate-lesson.py，cmp 对照 v030/MBI-01A-LDS-0.3.0.html，SHA-256 应为 `4d9b9b8cb7d4b4f67ca78bf3f952231ab60b69282bef2bfecff39670ec60a9b8`。离线打开冻结版核导航、讲义、图和 L1 路径。另验 v030/SHA256SUMS，空目录先解 archive/01A/lds-0.2.0 分卷 01–02，再覆盖 v030 分卷 01–05，逐字节核 run.json 与恢复的 mbi-01A-lds020/run.json。完整 report 依赖原路径和环境，缺条件单列。保留旧链日志、摘要与前后状态；不承诺原生 01B 可交旧 Builder。

未来正式发布仍需独立授权、可用正式链、实际字节验收，同一事务提交正式 HTML 和根索引，按大写课号、唯一标题、`lessons/week-NN/<小写课号>.html` 与实际文件回读 published-lessons。预览或 Delivered 均不计发布，不恢复暂停调度。

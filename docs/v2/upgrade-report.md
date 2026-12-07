# V2 样板升级交付报告（#9）

日期：2026-12-07（北京时间）。本轮只验收样板，不迁移、不发布新正式课、不恢复日更。基线为 #2 冻结提交 `f6225b2a424f65740bd374ca49e5f4fe7b801ef276deb835662989cb12cbb076`；#8 交付提交为 `6f2a3b2c0354d074b40fcb0160968dffe1a8661b3197c27244337417e159397f`。

## 交付入口与工程决策

- [02A V2 独立 HTML](../../samples/v2/week-02/02a.html)、[可编辑源目录](../../samples/v2/week-02/02a-source/README.md)、[课程目录](../../index.html)：样板区独立于正式进度；下载一个 UTF-8 HTML 即有正文、讲义、图、工作台和内嵌证据，离线不必安装运行时。外链供主动查证。
- [审计](audit/baseline-audit.md) 的发现是 V1 有效机制和实验判据应保留，但教学深度、阅读顺序、证据边界、颜色/控件、复制式页面开发需要收敛。#3 [教学契约](../../lesson-spec.md) 七段职责与 T01–T14；#4 [视觉契约](../../design.md) 25 个固定低饱和 token、阅读优先、D01–D10；#5 [公共模板](../../templates/lesson/README.md) 分离结构、样式、播放器、组件、域模型，确定性构建；#6 [研究](02a/README.md) 先推导再渲染，#7 [证据](02a/evidence/run-record.md) 先真实记录再内嵌，#8 样板集成，#9 质量闸门。
- 不用大段源码替代说明：对象职责、所有权、关键数据和方法分支在正文，固定版本源码定位默认折叠；独立讲义可不操作工作台而完整理解。保留三类资源等待与失败分母反例，默认引导，进阶参数自愿开启。中性主色，状态同时用标签/形状，不靠颜色传达结论。
- 验收记录基于实际文件、脚本和 CI；通过最终 CI 实际结果核验后记录。不能把测试计划当结果。

## 教学验收 T01–T14

逐项阅读 `02a-source/` 的实际 HTML 片段与生成结构，对照 [内容研究](02a/content.md)、[讲义](02a/handout.md)、[原课回归](02a/validation.md)、[源码索引](02a/source-evidence.md)。源文件中的符号及固定版本路径沿用 #6 已核对的研究，不宣称在 #9 重跑上游测试。

| 项 | 教学复核结果 / 可追溯位置 |
|---|---|
| T01 | 通过：guide，唯一问题「CPU 不满为何 p99 先失控」，三项目标、50–65 分钟估计、诊断卡产出；学习时长未对学员实测。 |
| T02 | 通过：lesson.json 的 guide/system/mechanism/implementation/experiment/verification/review 七角色，阅读顺序先机制后工作台。 |
| T03 | 通过：system + D1，cache hit 同步路径、受控回源/MySQL 权威、Outbox/Kafka 异步背景；K01→K02，K03/K04 及 W19/W21/W30 回访。 |
| T04 | 通过：envoy-intro/implementation、cache-intro、redis/valkey/queue、cache-tradeoffs：局部所有权和 H1/H2/breaker，I/O 交接和普通命令串行，有限队列、失败分母；逐层约束→推导→实现→异常→取舍→验证。 |
| T05 | 通过内容：D1 系统、D2/D3 Envoy、D4/D5 Redis/Valkey、D6 容量；标记背景/方向/所有权及模型简化，具体渲染见 D03/D05。 |
| T06 | 通过：Envoy ThreadLocalClusterManagerImpl/ConnPoolImplBase/ActiveClient 及 ready、pending、active breaker 分支；Redis/Valkey 主线程与 I/O worker 的交接、版本差异、BLPOP 与慢命令区别。26 证据 ID、77 固定链接来源在 #6 查验，测试断言只读；正文无需展开源码。 |
| T07 | 内容通过：experiment + L1 workbench；预测→步进→哨兵→终态、三组必做及两组反证，自由 144 组合，见 U01–U06 运行核验。 |
| T08 | 通过：模型与真实记录隔离；100 条到达守恒、成功样本 nearest rank p99、无样本、拒绝/超时/迟到分开；L2/L3 有来源与缺失信息。 |
| T09 | 通过样板门槛：verification/repro、单变量及反证；#7 隔离 Redis 探针两组实际运行与恢复、Valkey 公开证据可核查。完整 W02B 仅实验设计，不能验收真实链路结果。 |
| T10 | 内容通过：handout.html 连续叙述问题、原理、失败路径、取舍、证据，独立于源码及工作台；折叠与状态见浏览器记录。 |
| T11 | 内容通过：review 四类答题（机制/异常/迁移/证据）有答案依据与反例、自检、诊断卡；手填 run_id 不认证。 |
| T12 | 通过：实际 Chromium、断网、键盘、断点、字体、交互以及工程回归，见下。 |
| T13 | 通过 A 课内容门槛：机制复述、L1 预测与对照、选择证据和反证；不把 B 课实测任务冒充完成。 |
| T14 | 通过静态核对：独立路径，正式 manifest 与真实 h1/文件一致，4/96；回归基线检查见工程记录。 |

## 证据及原课保留

- #7 [实际 CI](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47611386275) 的 Redis 8.12.1 局部有限 EVAL/PING：3544/3544 PING，6 窗口，零超时，两个注入 SLOWLOG 14929/14878 μs，交叠 PING 最大 RTT 8.467/9.866 ms，恢复后 max 下降；不能声称整体 p99 变差。原始 manifest、逐请求与哈希已归档。#9 复算归档，不重新做实验。
- Valkey CM4 作者公开数据只作为 L2 诊断案例，实际版本/digest、p99、失败、重复波动未披露。与 L1 144 组数值、真实链路和生产 SLO 严格区分。
- 未执行本机 Docker、完整 W02 POOL/IO/SLOW/SLOW-IO 与 MySQL 真值对账、上游源码测试或独立真实 CPU 采样；学员实际复现仍待后续，不能把归档当本机运行。
- R01–R09 对照：D1 与 K01/K02、Envoy、Redis/Valkey、容量与 p99、取舍与跨课、独立讲义、实验设计和局部记录、来源状态、复述/反例/迁移与导出均有具体对应。R07 完整系统实测未执行（属于后续 W02B），R08 上游测试仅阅读。

## 页面、工程与回归记录

### 实际执行（最终通过）

- 被测提交 [3f7d6e6](https://github.com/linko-zhao/modern-backend-infrastructure/commit/3f7d6e63788d67fa3181b9d1ae87e3202e93226e48d26915dfc27d8735d47780)，[CI 47727643992](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47727643992)，job 146329496552，结论 **success**。Ubuntu 24.04、Node 22、Python 3.12、Playwright-core 1.56.1 / 实际 Chromium Headless Shell 141.0.7390.37。runner 已核对 checkout 等于触发 SHA。北京时间 09:14:31–09:15:06 完成浏览器和产物记录。
- [实际截图 artifact](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47727643992/artifacts/16020222106)（13 文件，8,456,245 bytes；2026-12-14 09:15 北京时间到期；SHA256 `8a3e62c9c3536636af0f6dccea4e44c487044043807d7fbadd775d564787e3f4`）。已下载并核对 zip 哈希；将原始 [release-check.json](release-check.json) 原样归档，包含实际断点、DOM 对比度、焦点、目录进度与下载字节数。截图包括 `02a/desktop.png`、`02a/mobile-390.png`、`02a/mobile-workbench.png`、`02a/workbench-current.png`、`02a/workbench-final.png`、`release/index-desktop.png`、`release/index-mobile.png`、`release/keyboard-focus.png`、`release/font-200.png`、`release/sample-mobile-heading.png`。
- 第一轮 [47727345681](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47727345681) 的模板与 02A smoke 成功，但新增入口测试在 Chromium file:// 原生 download 事件超时。已补充分离 file:// 导航和同源 HTTP 下载，README 在线链接及本地另存说明。第二轮实际 HTTP 下载 `02a-v2.html` 181660 bytes，与样板字节完全一致；本地有原 HTML，可直接打开/另存，未声称 file:// 触发原生下载。
- 在真实 CI 检查之外，实际访问 [GitHub Pages 目录](https://linko-zhao.github.io/modern-backend-infrastructure/) 与 [在线 02A V2](https://linko-zhao.github.io/modern-backend-infrastructure/samples/v2/week-02/02a.html) HTTP 200，分别与 main 目录及样板字节一致；修正后的目录已重验。样板 SHA256 `ddb39dd1ddba7b096d26b8f157f4d89ae7f2c29f50736c2dc4447d0ae1c81475`。
- 本地及 CI 执行：`node docs/v2/audit/verify-design-tokens.cjs`（25 固定 token、受限配色有明确用途；静态不是 AA 证明）、`node docs/v2/audit/verify-models.cjs`（原 01A/B/C、02A 模型与合成判据）、`node scripts/test-template.mjs`（确定性、A/B/C 变体、非法输入拒绝、模拟）、`python3 scripts/validate-lesson.py samples/v2/template-demo/index.html`、`python3 -B docs/v2/02a/evidence/test-evidence.py`（5 项）、`node scripts/test-02a.mjs`（144 组合、2216 快照、9 场景、比较、判断、导出、确定性构建与 77 固定链接）、`python3 scripts/test-release-index.py`；全部通过。
- CI 实际执行 `node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo`、`node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a`、`node scripts/smoke-v2-release.mjs`，全部通过。当前本地 Chromium 包装脚本无可执行二进制、本地未跑浏览器；不能把 CI 当作用户本机测试。

### 视觉 D01–D10

| 项 | 实际检查与结论 |
|---|---|
| D01 | 通过：设计 token 脚本、公共样式与成品静态验证、确定性构建，视觉截图保持灰为主。 |
| D02 | 通过：实际截图复核桌面导读/机制/工作台、390px 阅读、目录分层及焦点；样板非大 Banner，正文可读，V1 根目录原蓝色区域不重设计。 |
| D03 | 通过：1440/1200/1199/768/767/390/320 CSS px 依次实测，无页面整体横向溢出；1200 起目录打开，窄屏默认收起；320px 32px 根字号（200%）重排、390px 展开所有可见折叠仍无整体溢出。截图看出 200% 工作台需更多纵向阅读，不把不溢出等同最佳体验。 |
| D04 | 通过已测主路径：Tab/Shift+Tab、跳到正文、Enter/Space、目录本地链接/原生 summary、按钮、select、勾选、文本输入、模式、已禁用保存、悬停及焦点。焦点可见 2px solid，offset 3px，未裁剪；状态有文字，非 hover 才提供关键解释。 |
| D05 | 通过：D1 SVG 标签/边/矩形实际颜色检查、桌面截图；移动端文字路径可读，正文图关系、标签、单位及证据解释检查。 |
| D06 | 通过：9 引导场景、自由参数、预测/单步/播放/停止/复位、真实计时、切场景、保存/清除、部分/完成、页面隐藏事件通过；隐藏状态通过受控 document.hidden + 真实事件处理器模拟，并非实际 OS 切换后台。工作台前后宽度一致，状态和解释同快照，测试不声称所有动态高度固定。 |
| D07 | 通过：独立讲义打开和键盘关闭、默认折叠、源码和答案及所有可见折叠展开、无 JS 讲义；讲义切换不改状态；实际诊断卡下载两种状态。 |
| D08 | 通过限定范围：实际 DOM 采样初始/步进/hover/free/折叠展开，样板最低正常文本 4.814:1、控件边框或填色和 SVG 笔画 3.940:1，目录预览最低文字 7.123:1；无检查失败。展开态 1106 文字检查、13 控件、16 SVG 边/框检查，含图中文字；正文链接有下划线，目录 aria-current；焦点截图及 200% 与 reduced-motion 主路径成功。颜色检查不覆盖全部原生内部样式、装饰性边框、禁用控件、冗余 meter 或所有辅助技术/操作系统，非完整 WCAG AA 认证。 |
| D09 | 通过：实际 Chromium file:// offline，主流程零 HTTP 请求、零 console error/pageerror、无请求失败；无 JS 正文/讲义可读。入口经 file:// 导航和同源 HTTP 下载分别验证。 |
| D10 | 通过：T01–T14、原课及指标回归；正式课、路线及 labs 未变；单独预览。 |

U01–U06：U01 9 预设实际操作/144 组合纯模型；U02 真实步进/计时/复位/暂停/减少动效及受控隐藏事件；U03 初态/当前哨兵和终态逐请求表、分桶与无样本；U04 完成暂存、跨场景单变量、失败反例及清除、部分态禁用；U05 折叠、独立讲义与状态、阅读/回答；U06 最终和部分诊断卡在实际浏览器成功下载，样本/比较/反证、手填引用不认证。均达到样板验收边界。

### 基线、变动范围与限制

- 对 #2 冻结提交及 #8 交付提交执行 `git diff --exit-code <sha> main -- lessons labs curriculum-roadmap.md knowledge-map.md`：无差别。#9 还单独核对课程总规格、原周设计、研究来源，本轮未改；课程总规格在 #3 的教学规范更新属于既有授权变更。
- 通过字节比较冻结基线与当前 `index.html` 中两段 JSON：`published-lessons` SHA256 `51a82ffde649c49b3e1bd9c0e5e0469260a89e7084279fea6f701847f7b6157d`、`course-catalog` SHA256 `ae13f2cf43f733d1f72a2d2d43191ec6c7266744b2967731cbef2a98bfe7216f` 完全一致。目录四个正式 h1/路径、32 周、96 课，发布 4/96，最新 02A 原版。
- #9 修改 README/index/AGENT，新增 scripts/test-release-index.py、scripts/smoke-v2-release.mjs、docs/v2/upgrade-report.md、docs/v2/release-check.json，扩展现有 .github/workflows/lesson-template-check.yml。首提交 [9c39a3f](https://github.com/linko-zhao/modern-backend-infrastructure/commit/9c39a3f048220d497ddc8861ea2dc7033a1f9f34c767d6e37505b14b8496c7ec)，下载修正及验收提交 [3f7d6e6](https://github.com/linko-zhao/modern-backend-infrastructure/commit/3f7d6e63788d67fa3181b9d1ae87e3202e93226e48d26915dfc27d8735d47780)，最终验收归档提交由 #9 评论追踪；成品 HTML 与 #8 字节不变。
- `AGENT.md` 已同步实际样板、构建和测试命令；`lesson-spec.md` T01–T14、`design.md` D01–D10 与实际构建一致。design.md 末段“本阶段仅交付规范”及 validation.md 的旧待验收状态属于各自历史阶段记录，不回填为当时已验收；实际最新状态以本报告为准。
- 验收不等同全部 WCAG、Safari/Firefox/辅助技术兼容性、真实学员学习效果或完整中间件工程实测。移动端工作台纵向较长、200% 极窄屏阅读较密，仍可纵向操作；暂不扩大公共布局改动。未来正式迁移可进一步优化移动端操作路径，并逐课独立验收。自动任务核对仍暂停，不恢复。

## 后续实施（建议，不执行）

每个 issue 或单课独立验收，先设计再构建，禁止批量生成或恢复旧任务。

| 顺序 | 独立任务与门槛 |
|---|---|
| 1 | 先迁移 01A：保留截止时间/状态未知、MySQL 权威、原模型/业务不变量、原失败路径；V2 导读/机制推导/口述/讲义/固定来源，先在样板验证，授权才替换。 |
| 2 | 01B：保留真实 504 对照、已有记录与订单/Outbox 真值对账，不凭模拟称实测；B 课至少明确执行环境、窗口、采证、重复/恢复及未验证状态。 |
| 3 | 01C：保留幂等、重复副作用、重试预算和异步边界；C 课聚焦设计取舍、失效反例、选择依据，回归保持原判据，实验与 01B 口径不变。 |
| 4 | 授权后逐课复审 02A V2 正式化；02B 单独建立完整只读 cache-read 实验及实际固定到达率/对账，停止于证据不足处；02C 比较与迁移，不提前虚构结果。 |

新课生成规则：读取最新 main、AGENT、路线、知识地图、教学与视觉规范，锁定一节 A/B/C 和已有业务契约；先研究问题、约束、候选方案、源码对象与异常、真实来源及证据状态；再实现讲义和独立内容/领域模型；复用公共模板和脚本，静态、模型、实际断网页面及 T/D 验收；不通过或证据缺失注明阻塞，有授权才正式发布并原子同步 manifest，不把预览计入进度。自动任务保持暂停；后续需用户明确授权并改为这套逐课流水线后才恢复。

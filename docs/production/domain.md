# MBI 单课生产的领域规则

执行[单课生产契约](README.md)时，把下列要求加入对应[角色任务](prompts.md)。本页规定本仓取证、适用门禁、现有工具和交付路径。阶段迁移、整改轮次与授权以契约为准，身份和报告按[记录契约](records.md)。命令从仓库根目录运行。每次执行保留环境与版本、实际参数、退出码、输出和证据摘要，任一必需命令失败即停。

## S1 选课依据

`preflight` 只读核实授权所指主线、工作区、进度与候选，交出可选项、依赖和阻断事实。使用已经同步且能核证的最新 main，记录权威引用及完整提交 ID。本仓支持 64 位 Git 对象名。仅有本地 HEAD 不能证明主线最新。

```sh
git status --short --branch --untracked-files=all
git rev-parse HEAD
git rev-parse origin/main
BASE=$(git rev-parse HEAD)
printf '%s\n' "$BASE"
python3 -B scripts/test-release-index.py
```

若权威引用不同，改用实际引用。比对主线与工作基线，记录差异，恢复时从记录取回原 `BASE`。主控据下列证据决定课号和目标。

1. 对照[课程总规格](../../curriculum-spec.md)、[32 周路线](../../curriculum-roadmap.md)、[知识地图](../../knowledge-map.md)与根 [index.html](../../index.html) 的 `course-catalog`。按 W01–W32、同周 A → B → C 排序。固定一个工程问题、重点项目、沿链组件、版本切面、前置/当前/后续 K 和回访周。核对前课确实交接了所需机制、原件与实验条件。无前置时写明学习起点，不假定个人已学完。
2. 逐项对照[内容进度](../../content/STATUS.md)、`content/<课号>/`、已有运行和实际交付物，另核 `published-lessons` 和正式课件。归档、兼容跳转与合成样板不计数。先恢复同一运行。显式课号仍查先修，`next` 在授权范围按序找尚未达到目标的最早一课。遇到待补验候选先续办，遇到缺前置、并发占用、状态冲突或缺权时报告，不能根据目录存在就跳过，或按发布计数重写。已发布课只在明确授权修订时处理。
3. 只有旧版记录时，保留原状态和历史证据。在获准的隔离副本按新规做 S1–S3，复用可核实的教学材料，重新冻结候选并正式双审。历史 Reviewed 不能直接送构建。
4. 按目标、课型、实验与页面能力列出需验项、执行角色和通过证据。课型不要求的能力可给出具体依据。未运行的实机、无环境的浏览器、未完成的后续阶段均单列，不能改称不适用。若任务明确要求实测或结论依赖实测，缺失时阻断。

## S2 研究和设计交接

`research` 从[研究来源](../../research-sources.md)定位一手原件，按[教学契约](../../lesson-spec.md) §6、§8 交主张与证据表。逐条记录证据 ID、版本/tag/commit、发布级别、配置及开关、文件/符号/行号、对象所有权、正常与异常分支、对应测试、观测与反例。分列阅读测试、实际执行和教学抽象。实际能力以 `labs/week-NN/` 原件和运行记录为准。路线中的待核查项不能直接当事实。

### 统一订单系统与真实证据

- 按[统一业务实验](../../curriculum-spec.md#统一业务实验)核对图、代码、各步快照和答案。标清实际参与和背景节点。Envoy → Go 订单 API → MySQL 在写入时用同一事务保存订单和 outbox。同一 `request_id` 幂等，同键异载荷冲突。超时诊断区分入口响应、取消、事务终态及重试前独立主库读取。按业务键与尝试号核对订单和 outbox 计数。确认缺失时保留未知，不能用 504 或过早的空读证明回滚。
- 发布器向 Kafka 发送后再记状态，允许重复。用 `event_id`、`order_id` 和 `aggregate_version` 对账。Go Worker 按版本更新 Redis / Valkey 投影。区分主库真值、缓存命中与回源、积压、陈旧和重复副作用。关联 `run_id`、`request_id`、`event_id`、`attempt`，不以跨机日志时间推断先后。控制面实验区分应用 etcd 和 Kubernetes 自身 etcd。
- **L1** 仅教学模型，交假设、初态、输入、单位、边界、状态轨迹和反证。**L2** 仅可追溯的真实离线记录，交原始来源、日期、环境、适用窗口、数据片段及局限。**L3** 须在授权隔离环境使用合成业务数据，实际完成基线、故障、单变量对照、恢复，交运行包、复现命令、业务对账和清理记录。禁止操作生产数据、越权改变拓扑或把计划写成运行。
- 真实记录附版本、配置、负载、采样窗口、原始观测、单位、分母、公式、失败与未完成样本，缺失不填零。性能实验至少独立重复两轮并报告波动，未满足时标明局限。可解析、来源可核验、判据匹配分别判断。L1/L2/L3 不要求逐级过关，实机完成度始终独立记录。

`design` 将各目标与研究证据、预测、验证信号和验收产出逐一对应。按教学契约 §1–§10 安排七段职责、原则上 2–3 个核心机制、统一系统图、必要局部图、独立完整讲义、机制复述/异常推演/迁移题和答案判据。专门核对同周分工。

| 课型 | 本课应能交出的学习证据 |
| --- | --- |
| A 认识问题 | 机制图、事前预测、反例和首个待核验信号。可用 L1，指出现实取证路径 |
| B 取证与验证 | 复用 A 的假设与机制，交诊断卡、单变量对照、业务判据与复位。优先 L3，条件不足可用可信 L2。两者缺失只验可执行设计，列明 L2 未取得、L3 待复现及补验步骤 |
| C 比较与迁移 | 同一约束下比较设计或版本，交 ADR 或选择理由、迁移卡及 60–90 秒口述任务，明确代价、验证和回退条件 |

## S3–S5 候选与内容检查

`author` 和每次 `content-fix` 按[渲染契约](../markdown-render-contract.md)组织 `content/<课号>/`。以 `content.md` 为唯一正文，含独立讲义和分隔答案。附 `lesson-source.json`、`sources.json`、`review.md`、有绑定时的 `render.json` 和全部声明资源。本仓课程要求绑定讲义、答案，故真实候选需交绑定文件。无需 Toolkit 或第二份 `lesson.json`。

- **Source v1** 的 `schema_version` 为 `1.0`，`project` 为 `modern-backend-infrastructure`。课号 `id` 与目录一致，`type` 匹配 A/B/C 后缀。核对 `title`、`body`、`sources`、`objectives`、`prerequisites`、`sections`、`resources`、`acceptance`。按 [MBI 扩展](../../extensions/mbi.schema.json)，`extensions.mbi` 仅含 `knowledge_nodes` 和 `evidence_levels` 两个非空、元素唯一的数组。前者与实际 K 编号对应，后者只列有依据的 L1、L2、L3，不能把待复现当已执行。
- **状态**仅将 Draft、Reviewed、Content Ready 分别映射为 `status` 的 `draft`、`reviewed`、`content-ready`。主控依生产契约登记自动决策，在授权的可写副本同步元数据与进度。冻结时纳入完整元数据，禁止改写冻结输入。单纯推进状态时保持原 `sourceCommit`，证明除顶层 `status` 值外字节不变，保留变更前后摘要。Built、Verified、Published、Blocked 和个人学习状态均不写入 Source v1。
- **盲审隔离**。新稿用非空 `review.md` 索引已执行检查、原始证据和缺口，汇合后在获授权的可写记录中链接结论。Builder 只核非空。审查席只读相同教学输入及必要原件，不提供含历史判词或自评的 `review.md`、进度表、作者身份或其他席位的报告。构建者从完整受控输入核对文件。独立报告存运行目录，不能用课件旁的摘要替代。
- **身份**。冻结正文、教学元数据、来源、绑定、图解和所有声明附件，包括目录外 `labs/` 原件。按记录契约登记完整路径和摘要。单纯记录决策不新增教学版本。任何教学输入或绑定变化都须重新冻结、重验，不沿用旧页结论。

### 本地自检与整改回归

使用 Git、Python 3.9+ 和本地 Markdown 阅读工具。从任务包取已核实的 `LESSON_ID` 和 `BASE`。下列命令在对应授权副本执行。

```sh
set -eu
LESSON="content/${LESSON_ID:?}"
test -s "$LESSON/content.md"
test -s "$LESSON/review.md"
for item in lesson-source.json sources.json render.json; do
  python3 -m json.tool "$LESSON/$item" >/dev/null
done
git diff --check "${BASE:?}"
```

逐个打开正文、讲义、答案和证据索引的相对链接，复核目标文件与锚点。H1 匹配标题，H2 显示文字与顺序逐一对应章节索引，可见章节覆盖规定职责，验收指向相应章节。逐项检查五类绑定的唯一目标与类型、全部附件及图例。核对可见 `order-topology` SVG 的[统一节点和边](../../templates/lesson/README.md)，逐步复算 `mbi.order-replay` 声明的 L1 JSON，不输入 L2/L3 数据。

核查每个来源的唯一 ID、固定 URL、revision、path、读取日期及 verification。正文链接相对文稿，`resources[].path` 相对仓根。逐项执行 `test -f "$path"` 并核对真实路径限于候选或 `labs/`，校验 `source_ids`、类型、原件摘要与引用窗口。对固定源码用 `git show "$revision:$source_path"` 回读对应仓库对象，与完整附件逐字节比较。对象不可得时按渲染契约核对经查证的原件及 SHA-256，不能仅凭自报摘要认定 `source-confirmed`。交路径/锚点清单、主张到原件对照、逐场景轨迹、命令输出及保护检查。

### 内容双审分工

按 [T01–T14](../../lesson-spec.md#11-交付验收清单)逐项给定位和证据。S4 和 S5 复审都读同一完整教学快照。重叠项各自出证，整改按问题 ID 交前后对照与回归。

| 席位 | 应查内容与证据 |
| --- | --- |
| `teaching` | T01–T05、T07、T09–T11、T13。交目标与七段定位、无辅助复述、逐图说明、讲义独读对照、遮住答案的预测、异常与迁移试答及课型产出 |
| `technical` | T03、T05–T09、T13–T14。交关键主张到固定原件和分支的核验表、正常与异常轨迹、对照反例、实验层级、统计复算与业务对账。核对源码、附件、路径与授权范围，提交下述逐项核查清单 |
| 后续验证 | T07、T10、T11 等先审语义、绑定与静态路径，真实操作留 S7。T12 仅页面验收。内容目标在 S8 标明 S6/S7、T12 及未做的页面子项，不能提前判通过 |

S4 初审与每轮 S5 复审，`technical` 均须从冻结快照自行列出并逐个打开全部教学本地链接与锚点（含正文、独立讲义、答案和图解）、全部来源原件（含 `sources.json` 各条目）及所有声明附件（含目录外实验原件）。核对实际落点、版本、引用内容和适用范围。清单逐项记录引用位置、目标路径或 URL、锚点、版本或摘要、实际结果及证据位置，标明缺口。不得抽样、照抄作者自检或以文件存在代替打开核验。受盲审隔离的 `review.md` 由 S8 交付席独立检查。

## S6 构建与静态检查

`build` 在获准的隔离检出中核对 Content Ready 对应的候选与实际构建输入。按[转换契约](../markdown-render-contract.md#构建与校验)使用 Node.js 22+、npm、Python 3.9+、Git、unzip、cmp 和 SHA-256 工具。先按依赖锁准备环境，离线构建时不下载资源。`OUT` 是本任务获准的全新仓外产物目录。保存脚本、模板、Adapter、依赖锁、固定 LDS v0.3.0 ZIP 与 vendor lock 的版本和摘要，另列实际读取的 `review.md` 及状态变更后的元数据。校验与构建均不得改候选。首课的锁定版本与验收入口见 [01A 冻结基线](../acceptance/01A/README.md)。

```sh
set -eu
SRC="content/${LESSON_ID:?}/content.md"
node --version
npm --version
python3 --version
npm ci
node scripts/vendor/verify-vendor.mjs vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.3.0.zip
sha256sum package-lock.json vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.3.0.zip
python3 -B scripts/course_domain.py --regress
node scripts/build-lesson.mjs --source "$SRC" --output "${OUT:?}/one.html"
node scripts/build-lesson.mjs --source "$SRC" --output "$OUT/two.html"
cmp "$OUT/one.html" "$OUT/two.html"
sha256sum "$OUT/one.html" "$OUT/two.html"
python3 -B scripts/validate-lesson.py "$OUT/one.html"
```

隔离回归入口在一次性副本执行 `npm test`，包含 V2 模板、`node --test scripts/test-markdown.mjs` 合成回归、发布索引和 `node scripts/verify-design-tokens.cjs`。设置非空 `MBI_PLAYWRIGHT_MODULE` 时另跑合成夹具 C07，不能代替 S7。逐项保留 C01 标题/目录/锚点、C02 语义和代码角色、C03 折叠与单份内容、C04 资源/源码/工作台、C05 错误输入拒绝且不覆盖、C06 字节一致与保护检查。负例在隔离夹具验证，正向检查另对照本课实际输入与 HTML，含真实课目录下的专业静态门禁。封存一份验收 HTML，不将 Git 忽略的 `previews/` 当成已共享的交付。

## S7 页面验收

`functional`、`visual` 分别取得同一 HTML 的独立单文件副本和相应教学输入，实测前比对摘要。各自使用完整 Chromium，记录精确版本。以下依赖如未备妥，在各自获准的测试目录 `PW_DIR` 预装，不能只安装 headless shell。`HTML` 指向该席验收文件，`SHOTS` 指向该席证据目录。功能席运行 smoke，视觉席独立实际看图和测量。

```sh
set -eu
npm install --prefix "${PW_DIR:?}" --no-audit --no-fund playwright-core@1.56.1
export MBI_PLAYWRIGHT_MODULE="$PW_DIR/node_modules/playwright-core"
export PLAYWRIGHT_BROWSERS_PATH="$PW_DIR/browsers"
"$PW_DIR/node_modules/.bin/playwright-core" install chromium
sha256sum "${HTML:?}"
MBI_SCREENSHOT_DIR="${SHOTS:?}" node scripts/smoke-markdown.mjs "$HTML"
node scripts/test-markdown-geometry.mjs "$HTML"
sha256sum "$HTML"
```

不带合成专用 `--fixture`。完整脚本须成功退出，必须有真实 200% 缩放结果。按[设计清单](../../design.md#9-视觉交互验收清单对应教学-t12)和锁定 LDS 规格执行 C07、T12、适用 D01–D10。两席均用断网 `file://` 覆盖 320/390 CSS px、宽屏、适用断点两侧、浏览器原生 200%、键盘、减少动效与无 JS，留存操作和观察记录。按以下侧重补足脚本未覆盖项。

按 [#23](https://github.com/linko-zhao/modern-backend-infrastructure/issues/23) 对每课执行以下检查。功能席保留两条脚本的命令、输出和退出码，视觉席独立复核真实页面。缺测、正例失败或负例漏检均不得进入 Verified。

1. 离线加载 1920×1080、1536×864、1366×768、1280×720、1024×768、390×844、320 CSS px 宽的页面。等字体加载、图片解码完成，另测 LDS 宽度 75/48/30rem 和高度 40rem 断点两侧。按实际侧栏或流内布局判定，覆盖短视口、200% 字号与原生缩放后的重排。
2. 从页首至页尾再返回，连续慢滚和快速滚动均跨过正文、每幅图、每个工作台及其前后边界。用 `requestAnimationFrame` 逐帧记录方向、速度档、滚动位置、可用视口宽、目录 left、正文中心和图像、工作台边界。同一视口桌面吸附目录 left 极差 ≤1 CSS px，正文中心与可用视口中心偏差 ≤1 CSS px。目录与内容不得重叠，页面无横向溢出，普通图等比且不越过正文。实看缩小后的文字、箭头和图例。
3. 目录卡片圆角可见、无下划线，当前项唯一。紧凑模式用键盘开合、Esc 返回、选章收纳并聚焦标题，跨断点不丢焦点。跳至页尾并用 Tab / Shift+Tab 往返，检查末章高亮以及最后可操作项的焦点环完整、无遮挡。逐图键盘打开共享放大窗，核对图注、来源、适屏与原始尺寸、方向键局部滚动。分别用关闭按钮、Esc 和遮罩退出，焦点回触发按钮，视口不变时阅读位置恢复。无 JS 复核图与文字替代。
4. 逐工作台核对重排前后控件、焦点、参数、结果和诊断，按下表实操。01A 另对照源文件核查订单系统地图、504 事务状态对照图及订单实验。保留来源链接、锚点、离线 CSP 和领域行为检查。
5. `test-markdown-geometry.mjs` 在隔离页面分别引入目录横移和普通图超宽，逐项确认对应断言能拦截，验收 HTML 前后摘要一致。按视口保存帧坐标、关键截图和操作日志，失败时标出复现步骤、方向、帧、滚动位置、元素及实测值与阈值。

| 席位 | 实际操作和验收证据 |
| --- | --- |
| `functional` | D03–D04、D06–D10。查控制台和外部请求、H2 目录、深链与历史、焦点、折叠、附件下载、宽图与无 JS 静态轨迹。逐工作台和场景预测、步进、播放/暂停、切换和复位。验证清预测、停播放、保留选定场景、每步状态/诊断/单位同步，交操作矩阵、日志和截图 |
| `visual` | D01–D08、D10。查实际 DOM 与截图的最终颜色、对比度、层级、中心轴、目录开合、局部滚动、焦点、图例、表格、源码、证据标签及全部操作状态。交分视口、缩放、章节与状态的截图索引、观察和判据测量值 |

两席按职责共同覆盖 C08。功能席逐项对照 T01–T11、T13–T14，复读成品正文与独立讲义，核对图、源码、实验、业务计数、L1/L2/L3 和答案无遗漏、重复或改义。视觉席核对上述内容可见、可辨、可读，含无色提示和状态变化。适用项不因脚本无断言而豁免。页面暴露的候选源问题（含绑定、图解）回内容环交 `content-fix`。`page-fix` 仅改获准的构建与呈现层输入，交差异、复现和回归依据。禁止手改 HTML 产物。按契约完成相应复验后回 S6 重建，再做完整页面双审。

## S8 交付与正式入口

### 保护检查

写作、内容整改、构建和页面整改均由对应角色在实际工作副本复查，`delivery` 独立执行。正式写入前要求受保护路径相对基线无差异。检查未跟踪文件和实际输出目录，逐项核对全部变更与授权路径，特别是实验原件、忽略的预览、历史记录和调度。索引检查成功也不能放过越界差异。

```sh
set -eu
git diff --check "${BASE:?}"
git diff --exit-code "$BASE" -- index.html lessons archive .github/workflows
git status --short --untracked-files=all
python3 -B scripts/test-release-index.py
```

`delivery` 回读最新主线、证据清单、实际可访问的交付路径和字节，复算适用 T、C、D 项及保护检查。由该席独立打开 `review.md`，逐项核验其中全部链接、锚点、来源与附件，对照原始记录核实结论、未执行项和证据缺口，提交定位与核查结果。内容目标仅交 Content Ready 源与证据，页面未执行项列入运行决策。预览目标另核 Verified 单文件和证据，正式进度不变。分别列工程实测、未验证边界和残留问题。不能以路径存在、摘要相等或历史 CI 绿色代替内容与页面验证。

### 发布边界

当前 Markdown Builder 只接受预览，页首固定为「预览（未发布）」。**当前请求 `publish` 应阻断**。不得复制预览、手改 HTML 或借用 V2 JSON 的 `--formal` / `--replace`。正式链路可用且有独立授权后，执行以下门禁。

- 核对实际正式字节已完整验收。与已验收页面不一致时重新构建、验收和交付审查。主控在授权事务中同一提交保存正式文件、入口和必要记录。根 `index.html` 的 `published-lessons` 以大写课号为键，`title` 等于实际唯一 h1，`path` 为 `lessons/week-NN/<小写课号>.html`。保留 `course-catalog`、归档永久地址和未被该课替换的兼容跳转。
- `release-check` 从正式目标回读提交、文件、摘要、课号、标题、路径与链接，核对目录计数、最新课及预览标记不存在。按批准清单检查基线差异，重跑 `python3 -B scripts/test-release-index.py` 和 `MBI_SCREENSHOT_DIR="${SHOTS:?}" node scripts/smoke-v2-release.mjs`（使用上述 Playwright 环境）并保存输出与截图。回读不一致或仅部分写入时阻断，不能重复写入或补记已发布。发布不恢复调度。

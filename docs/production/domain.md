# MBI 单课生产的领域规则

涉及动态推演时，S3 明确场景、预测、分步反馈与复位，保留静态推演路径。S7 在实页检查答案默认隐藏、切案和复位清除旧状态、键盘焦点可达；支持自动播放时验证暂停和切到后台后停止推进。按明确指向讲义的唯一链接定位入口，不按链接顺序猜测。

执行[单课生产契约](README.md)时，把下列要求加入对应[角色任务](prompts.md)。本页规定本仓取证、适用门禁、现有工具和交付路径。阶段迁移、整改轮次与授权以契约为准，身份和报告按[记录契约](records.md)。命令从仓库根目录运行。每次执行保留环境与版本、实际参数、退出码、输出和证据摘要，任一必需命令失败即停。

## 日常选课与工程边界

按[日常生产](README.md#日常生产)与下方 V3 课程路由选择。Go 分布式交易以实际请求、数据库提交、outbox 和结算的分别证据为准，不能由超时断言未提交，也不能由 outbox 推断已结算。保留 S2 专业证据、S4 双审和适用的 T01–T14。旧 32 周选课、Source v1、模板命令、全量矩阵仅供历史核查与显式回退。

隔离回归 01B 时，仅复制 candidates/MBI-01B 下除 lesson.html、reading.md 外的原件到仓外。适配器只允许运行与 Git 归档逐字节一致的 build.py 生成证据视图，原件包不含临时转换。新稿直接绑定工作台，不引入预处理脚本。

## S1 历史选课依据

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

## S6 历史模板构建与静态检查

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

## m2.v1

**V3 路由和接入记录。** 当前默认 Toolkit。以下只规定 MBI 如何向[公共流程](README.md#m2v1)提供事实、门禁和反例，沿用[身份与恢复](records.md#m2v1)和[公共判例](tests.md#m2v1)。文中 02–10 指 [MBI 各 M2 任务](https://github.com/linko-zhao/modern-backend-infrastructure/issues/58)。M2-R06 仅核对 [MAR 的共同索引所在单](https://github.com/linko-zhao/mini-agent-runtime/issues/77)，MBI 不引入旧 Profile 或额外审批。两仓按各自实际教学条件推进。

### 保护基线与拒收条件

从 [M1 复审](toolkit/m1-review.md)合并点 `dfa8129646f314ed19f33438e59032cf4f62a6f87cca58d56d5cb76c53d0aee7` 到本次 [main](https://github.com/linko-zhao/modern-backend-infrastructure/commit/9ba9d5d4d24272968c52e87ea3a12f849f7c28a985178248be10ff5bcec3fade)，[PR 56](https://github.com/linko-zhao/modern-backend-infrastructure/pull/56)、[PR 57](https://github.com/linko-zhao/modern-backend-infrastructure/pull/57) 合计新增 `docs/curriculum-v3/` 下 12 篇文档，改根目录 README、curriculum-spec、curriculum-roadmap、knowledge-map、research-sources 五份 Markdown。[规格验收](../curriculum-v3/acceptance.md)记录送审时点，合并批准了教学设计。选取、冻结、原实验和发布规则未切换。01 仅允许四篇 production 文档追加未来章节。上述获准差异与转换期间的零写入要求分开核对。

| 只读对象 | 原件与校验 | 缺失或冲突时 |
|---|---|---|
| 01A | [baseline.json](../acceptance/01A/baseline.json) 锁定 sourceCommit、buildCommit、旧 candidateId/pageId。08 从 sourceCommit 取 `content/01A` 正文，从 buildCommit 取 vendor 锁及 LDS 0.3.0 ZIP，另取 v030 冻结预览。逐一核正文、ZIP、预览的 SHA-256 和同版运行、审查、交付记录 | 追回原版重验 08，不换用新页。09 另权隔离回退时逐字节比预览，再查导航、图、讲义和 L1 路径 |
| [01B 历史 Draft](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) | 固定记录头 `0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137` 的 `docs/acceptance/01B`，取档提交 `d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b` 的 `content/01B`。按[取证表](toolkit/evidence.md)分验 42 件教学快照的旧身份及 33 件转换输入的独立摘要，研究和实验两份说明、七件实验仅供核证 | 06 核固定树、清单与字节，缺档停取证，禁止追浮动头。新稿须独立冻结 64 位 Git 对象，不得只换 kind |
| 旧订单实验 | `labs/week-01` 树 `ffd66b6a73c82fbc5706c7bac1ac24845cfe12c6ba8f43de5b0258987a4ea350` 的 Dockerfile、compose.yaml、envoy.yaml、go.mod、main.go、run.py、schema.sql 与旧候选同名原件逐件比对 | 事实错退 S2，缺读者附件退 S3。禁止改拓扑或重跑旧实机补缺 |
| 状态、目录与历史 | 04 对账 [content/STATUS.md](../../content/STATUS.md)、[index.html](../../index.html) 的 course-catalog 与 published-lessons、`lessons/` 正式字节、`archive/`、`previews/`。旧发布表为空，保留 0/96。仅同号、同标题、路径和实际文件一致的正式页计数，归档跳转、旧 4/96、样板与预览排除 | 缺页、重号或计数冲突停 S1。V3 只映射有据项，未知不填零。10 列迁移缺口，另获发布授权且有正式链后才可同事务更新并另席回读 |
| 工具及其余保护域 | 继承[领域 watch 全集](toolkit/domain-boundaries.md#保护快照与-01a-恢复)，含指令、教学规格、生产规则、原始验收、脚本、模板、samples、扩展、根依赖锁、vendor/lds、旧工具路径、CI。加验 V3 文档及 [Toolkit 三锁和规范](../../tools/learning-toolkit/README.md) | 04 只读消费 `protected_paths`，该短表不足以证明全树不变。06 逐件核工具、适配器与环境，变更退 S6，涉及授权或规则更替先退 S1 |

06 按 C06 在扫描前固定隔离 Git，核主仓与隔离副本各自基线。转换前后及异常均查全树，含忽略、未跟踪、空目录、模式、链接原文、HEAD、引用、索引、Git 状态与缺席清单。独立复核 external 的 archiveTree、recordTree、candidatePR、获权 Cloud 位置 oldPreview 和 schedule。方案 C 只核[静态退役依据](toolkit/evidence.md)，不推断平台已删除任务或撤权，不查询个人设备。外部不可读判 BLOCKED，空目录变链接或目录计数漂移判 FAIL。三例均拒交、保全前后原始证据和现场，禁止跟随链接或覆盖恢复。恢复凭据或由责任方处置漂移后，主控先从 S1 重核范围与保护，重新取双端见证再续，不把未知登记为缺席。

### 课程路由与冻结证据

1. **02 选课。** [现行领域脚本](../../scripts/course_domain.py) 的 `select` 按 32 周、96 课和 A/B/C 查表，前课按内容检查，`_knowledge` 只读 K 两位编号。保留旧 `_directory` 守卫。V3 按授权映射分流，含 `required_checks` 课号入口。用合法非 A/B/C 号走 next 和显式选取，均须生成全岗位检查表，未知号、越权、占用冲突退 S1。只有 T01 沿用原三号，W04 B 可追 T20、T31，禁止按旧号推算新课序。
2. **02 路线。** 以[题内表序](../curriculum-v3/weekly-mapping.md)从 E0 到 E8 遍历 40 专题，T35、T39 不按编号重排。270 基础单元含 154 个独立实践 P，不据行数生成课件。按[容量](../curriculum-v3/assessment.md)组合或拆分，留单元片段双向索引。A/C 各 30–45、B 40–60、P 独排 45–60 分钟，跨故障窗口、实现边界或超量先拆。无固定总课时。检查[知识图](../curriculum-v3/knowledge-mapping.md) K01–K22、Y1–9、J1–9 共 40 点 114 边，拒重号、环、首教晚于使用或选修倒灌。Y10–13、J10–13 随扩展进入。
3. **03 来源。** 旧 `candidate_files` 查 Source v1、sources、render、订单图和声明资源。新稿按 Markdown 自足，保留独立讲义、分离的题答、系统图源、静态推演、版本与原件。来源、证据等级和教学映射由系统另列，状态与评语不进内容根。供读者下载的原始记录照常冻结。增强须 S3 显式定版、S4 技术独审。缺绑定或资源退 S3，禁止 S6 临时补写。
4. **03 引文与 04 整件。** [01A SYS](../../content/01A/sources.json) 指向 [原规格第 34–62 行](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/curriculum-spec.md#L34-L62)。PR 57 后该段字节相同，全文 SHA-256 从 `6703a3f20af5d86803b61df8b4395367d5241c9f600a13971c6b68fd5b3fbcc2` 变为 `24d2819ab79baace9059c581d6528e4f5df911b25bf68394e555fa626b9351b3`。`_local_source` 有原对象时验原摘要并比引用窗口，缺对象回退全文比对此处会失败。错版、引文改动或比对失败退 S2 查原件再冻结。旧运行只在原冻结检出核原全件，缺件暂停。旧 `status_bytes` 仅许授权投影顶层 status 从 draft 到 reviewed 再到 content-ready，嵌套字段或其余字节变化均拒。换课序、主线或规则摘要退 S1，即便只追加未来规则也不跨版续签。
5. **10 退出复核。** 移除进阶 32 方向 54 单元、高级 49 方向 98 单元及 ADV1–4，仍须从四自测沿基础走完各段退出条件、六条源码线及 Go Runtime、INV-01–10、G1–6 与 E8 综合故障验收。选修只能从局部已验断点隔离进入，退出复验原基础快照。按[工程路线](../curriculum-v3/engineering-roadmap.md)查独立实现、故障、恢复与答辩原件。这里只确认设计要求，尚无真实毕业或试学证明。

### S1 只读接口（02）

仅显式 `contract=m2.v1` 走 `course_domain.select(repo, lesson, authorization, context=…, selection=…)`。旧接口和目录原样使用。预检从 main 读 `projection(repo)`，按固定版本的单元表、知识表与迁移表派生身份。四项自测是学习入口。基础路线用 `electives=False`，ADV1–4 只列方向和局部知识，尚未拆课。编排方用 `practice` 指定需要单独出课的 P，其他 P 保留原任务和独立判据。`layout` 按单元列各段分钟、故障窗口和实现边界，再用 lessons 组合有序片段，逐课核时长与边界。`legacy_lookup(graph, "v1", "04B")` 可反查课件、单元与段号，独立实践没有课件时首项为空。W01 B 的迁移去向含 T05 演练，01B 课件本身只对应 T01.02。基础单元仍查前一项真实交接，发布先修只追溯前一有课件的单元。新号只作映射，不能据此写目录。

授权绑定课程、图摘要、主线、工程基线、工程记录摘要、课件列表及隔离资源根。预检交入已核实的知识、正式交接与实践等凭据摘要。主线核对 HEAD 完整提交。隔离资源根禁止与主线原有路径和保护范围重叠。工程记录另核所涵盖单元、授权基线完整 Git 提交、原件及实读字节。01B、01C 要求前课正式 PASS 回执与本图同版。01B 按下表顺序交五组设计、材料与交接摘要，缺证交 #66 登记。01C 另核 T01.03 独立索引和时间线。历史候选与个人学习状态不参与判定。

新选先由主控分配小写 UUIDv4，固定到本次选择，按 next 或授权课号核准入。页面目标在内容已达标而建页受阻时跳过本课，原运行持锁重核仍留在本课。无合格项取 rejected 逐课查看缺证，不建运行。仅选修可用 enter，按授权局部断点核快照、隔离凭据及截至该点的首教，退出时用 `return_to_base` 核封存及基础正反复验凭据。持原锁重核传回固定 selection，动态 qualifications 另取，映射或先修变更退 S1。合成课程 C 仅供[接口夹具](../../scripts/m2_test_selection.py)，未接入生产派工。

### 首课到迁移课的三次判断

**01A → 五次只读研究。** 01A（T01.01）内容 1.0.0、L1、冻结 Verified，旧 S8 只交预览，未发布。08 查 [Go、并发、数据库、网络四项自测入口](../curriculum-v3/course-positioning.md)，核 K01/J1、504 双时间线、未知与改判信号。按[迁移顺序](../curriculum-v3/migration.md)逐行分记研究设计、可交接材料、学习者实作三栏。以下为应收原件，本次不签交接。

| 研究设计与判据 | 教学材料需可定位版本、入口、指引及反例 | 学习者独立产出 |
|---|---|---|
| T01.V01 · 版本差异 | Envoy 1.39 与 1.40 路由时限原文及配置条件 | 有出处的差异卡 |
| T01.N.S · 超时重置 | Envoy Filter::onResponseTimeout 至上游重置分支 | 调用边和停止等待方 |
| T01.N.T · 相反预测 | 同版测试断言、整体与单次超时反例 | 区分重置和事务结局的预测 |
| T01.DB.S · 提交 | MySQL ha_commit_trans 分支，关联 Go 终态 | 调用边及提交条件 |
| T01.DB.T · 反证 | 同版测试、提交前后相反分支和独立主读时点 | 断言与改判条件 |

08 缺必要材料时逐项登记原件、缺口、责任和复验条件，由课程负责人另获授权交研究、作者席补证，教学和技术新席独核后回 08。个人未练习记未知，不单独挡备课，AI 不代做或代签。明确的实践先修仅限制对应资格。能定责可报审计完成，无法判断则审计 BLOCKED。交接明细 PARTIAL 或 FAIL 均拒入 09，冻结、个人进度和旧候选都不能补签。兼容可保留，局部问题建议局修，目标或工程不符建议重制，均不授权改首课。

**01B（T01.02）。** [同版教学交接](01B-handoff.md)通过且其他先修、授权齐备，未发布也可预制内容。09 A 核 08 同版交接及真实内容授权，只用独立新候选。09 B 另核适用的 07 与建页许可。旧两批十场十七发按批次、运行、键、尝试分列。B1 缺首读不补零，B2 首次终态后、重发前独立主读，before 订单/outbox 0/0，after 1/1。追加 15 秒只补第二尝试。单有 504 或过早空读仍未知。历史 L3 回读限 L2，三盲案限 L1，混批、倒推或错判退 S2。独立教学席遮答验诊断卡，B55 是试排，生产成本和学习负担分记。

**01C（T01.04）。** 仅有迁移设计。02 单独核 01B 正式教学交接、T01.03 从原件独立重排的只读索引和时间线、K01 等先修及本课授权。任缺一项停 S1，10 复核。不得拿旧 01B 抵扣，亦不得将订单确认外推为受理、成交或记账确认。

### 领域门禁如何复验

05 依[单课规范](../../lesson-spec.md#11-交付验收清单)和上文内容双审分工，冻结同版核以下 T 项。按[单元与证据](../curriculum-v3/weekly-mapping.md#二单元与证据)追踪每项 T13 产出。省 A 时标明题头沿用的旧机制及先修，省 B 时在 P 核真值与反例，基础省 C 时在阶段 ADR 比两案，选修无 C 时在返回基础前口述取舍。独立 P 留首试与反证。未列独立 P 的基础题在 B 独交首差和反例，并指向承担该能力的其他 P。05 逐项核承接位置、原件和判据，遗漏即拒绝内容批准，退 S2 补教学设计再重审。旧每周真实实验责任按旧课回读，新路径逐项核实践去向，无法等效时 05 阻断并报课程维护方另行裁定。E0 只读订单，E1 在新隔离库演练登记，均不验交易不变量。E2 才用新账套按阶段核[业务不变量](../curriculum-v3/domain-model.md)，旧订单和 outbox 同事务写入不能证明成交或结算。

| 教学项 | V3 应交证据与拒收点 |
|---|---|
| T01 工程问题 | 一个问题、2–3 项可验目标、课型、用时与产出 |
| T02 教学结构 | 七段职责逐项定位，合段标明承担内容 |
| T03 连续性 | 当期系统图、权威读写方、知识先修、跨组件因果与回访，禁止套错订单图 |
| T04 深度 | 遮住讲义和源码仍能推导机制、异常、取舍与反证 |
| T05 图解 | 逐图指明问题、对象、状态、图例和推断边界 |
| T06 来源 | 逐件打开链接、源码、测试、原件，核版本、所有权、正常与异常调用边 |
| T07 实验 | 先预测再逐步查证，留观察、解释、反例、参数、反馈和复位 |
| T08 分级 | L1 模型列假设和轨迹，L2 离线诊断列真实原件、窗口、分母及缺失，L3 另权隔离合成数据，交运行清单、基线、故障、对照、恢复和清理。三者独立，不凭读测升级 |
| T09 取舍 | 对照方案、业务对账、反证与复位，未跑只验设计 |
| T10 讲义 | 正文与独立讲义均自足，同结论、异常和取舍 |
| T11 理解 | 遮答验机制、异常与迁移，要求可反驳的独立产出 |
| T12 实页 | 06 提供单件，07 按下表实验。纯 Markdown 可止于 Content Ready，列 T12 和页面子项未执行 |
| T13 课型 | A 机制图与预测，B 真实证据诊断卡及未验边界，C 简短设计选择或 ADR（C40 交短 ADR）、迁移卡与 60–90 秒脱稿口述。课型省略时核上列承接证据 |
| T14 范围 | 内容亦核授权、保护和预览隔离。07 在 S8 逐件回读，发布另核 |

06 保留旧双建和回执，另核 Toolkit 实物。拿旧回执替新页退 S6。MBI 领域预览必须提交独立 UTF-8 单文件，内嵌 CSS、JS、图与主流程数据。目录只验兼容，Plain 只证静态可读。07 以[设计清单](../../design.md#9-视觉交互验收清单对应教学-t12)和上文 S7 实测矩阵为下限，功能、视觉独测，专业席另核 T 项语义、诊断和业务计数。D 为页面项，区别于 M2-D 决策和专题编号。

| 页面项 | V3 实页证据 |
|---|---|
| D01 | 实际色值比对 25 色 token 与别名、对比度 |
| D02 | 截图核层级、主操作、字号间距和触控目标 |
| D03 | 目录仅列作者声明的一级教学章，按顺序核对唯一锚点，讲义独立于主目录。各断点、长短屏与快慢双向逐帧轨迹。桌面目录横移极差、正文中心偏差各 ≤1 CSS px，横移和超宽图负例均须拦截 |
| D04 | 键盘、目录收展、历史深链与焦点回归。按作者声明的一级教学章顺序核对 D03 目录，普通子节深链应唯一高亮所属一级章，独立讲义区域保持末个教学章高亮。 |
| D05 | 图、线型、证据标签、单位、失败和缺失不靠颜色猜测 |
| D06 | 工作台三盲案按适用范围核预测、切换、复位、改宽与状态同步 |
| D07 | 页首易发现的独立讲义入口（可在正文起点或 Header），键盘及离线无脚本可达，讲义、源码详情和答案默认折叠，题面可见，展开不改状态 |
| D08 | 实测普通文字对比度 ≥4.5、必要非文字 ≥3，320 px、字号及原生 200%、减少动效和焦点可见 |
| D09 | 真实断网 file:// 验请求、控制台、下载及禁脚本静态答案 |
| D10 | 成品逐项回查教学原件与旧课回归，禁止为版式删改门禁 |

07 逐项重放 [MBI-01–07](toolkit/m1-review.md) 的 F01 焦点、活动项可见性、改宽工作台、横滑提示、末尾 LF、图窗名及令牌问题。M1 四组合双轮每轮 77 件及三项 P2、四项 P3 处置仅对原样本有效。旧 DOM 探针无法覆盖时由 07 交等效实页正反例，未证明等效或 T12 未过即阻断领域交付。事实退 S2，稿件或增强退 S3，呈现退 S6，验页环境退 S7。重建后新席重验，不补丁 HTML。09 另验旧链回退，原生稿不强交旧链，10 据实评估切换与发布限制。

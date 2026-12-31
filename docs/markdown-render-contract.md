# Markdown → LDS 转换契约

## 范围与来源

正文以 Markdown 为唯一事实来源。Builder 保持正文顺序，不补写教学内容，不要求另存 `lesson.json` 或手写 HTML。LDS 提供页面、图表、折叠和控件；[教学结构与 T01–T14](../lesson-spec.md)、统一订单系统、来源及 L1/L2/L3 由本仓负责。生产状态与审查依据[单课生产契约](production/README.md)和[领域规则](production/domain.md)。运行预览命令不改变内容审核、实验执行或发布状态。

| 输入 | 职责 |
| --- | --- |
| `content.md` | UTF-8 正文、章节、问题、静态实验解释、讲义、答案和可查证链接 |
| `lesson-source.json` | Source v1：`schema_version: "1.0"`，`project: "modern-backend-infrastructure"`，匹配的课号/课型、标题、目标、前置、章节索引、资源、验收、内容状态和 [MBI 扩展](../extensions/mbi.schema.json)；`body` 为 `content.md`、`sources` 为 `sources.json` |
| `sources.json` | `schema_version: "1.0"` 和 `sources`；每条有唯一 ID、标题、HTTP(S) URL、仓库、固定版本或提交、源路径、读取日期（`YYYY-MM-DD`）和核查状态。技术主张与证据的对应关系由作者和审阅者核对 |
| `review.md` | 非空记录，索引阅读、来源、工程验证和未执行项。Builder 只检查非空，不读取其结论作批准依据 |
| `render.json`、已声明附件 | 前者只绑定表现；后者提供图、数据或固定源码，教学所需的理解不依赖打开附件 |

## 语法与映射

使用 CommonMark + GFM 表格，不识别 front matter、MDX、自定义容器或其他 GFM 扩展。禁止原始 HTML。普通正文、强调、列表、引用和行内代码使用语义 HTML。H1 与元数据标题一致；H2–H4 不能跳级，标题只含文本、强调、粗体、行内代码。一级目录只收录普通 H2，顺序同正文。子标题保留深链，不单独入目录。

- 阅读栏、独立讲义与工作台面板上限为 43.5rem（默认 696px）。可见 H2 与目录使用连续的两位编号，编号不参与锚点计算。紧凑视口下，共享 Shell 将目录替换为原生章节选择，禁用脚本仍可用原生折叠目录。「去实验」指向显式 experiment 章节，缺少该标记时取首个含工作台的普通 H2；都不存在时不显示。
- 页首导读列表逐项显示 Source v1 的 `objectives`。正式目录中的机制与验收章节取自 `sections.kind`，源码、答案、独立讲义按绑定呈现。没有单独标注的关键结论、图题或证据标签不从文案、顺序、强调样式推断。图按正文顺序编号，图题取资源 description，缺省时取 alt，图注保持作者原文。图注后的「文字说明与来源」显示普通图 alt 或宽图等价段落，以及附件的仓库相对路径和已登记的来源 ID。

标题锚点按显示文本计算：只保留 Unicode 字母、数字、下划线、ASCII 连字符和空格；剪掉首尾空格，转小写，每个空格转一个 `-`。相同基名首次不加后缀，之后加 `-1`、`-2` 等。空锚点和最终冲突阻断。例如 `## ？！` 不产生有效锚点；`## **订单** A  B` 的 ID 为 `订单-a--b`。正文可用 `#原始锚点` 或编码后的等价 URL 片段。以 CLI 与浏览器生成结果核对链接，不使用另一个锚点算法。

| 输入 | 读者看到的结果 |
| --- | --- |
| 表格 | LDS Table，语义列标题，键盘可达的局部滚动区 |
| 围栏 `语言 角色` | 保留代码字符、空白和语言类，具名局部滚动。`command`/`signature`/`run-data` 可见，`pseudocode` 默认收起；只有角色时语言为 `text`。未指定或未知角色、无角色的缩进代码阻断 |
| 独立图片 | Reading 内的 Figure，图片直接置于 `.lds-figure-media`，保持固有比例并居中缩小。alt 必填，图末图注取 Markdown 图片 title，省略时取 alt。图例、依据及文字替代写在正文 |
| 链接 | 本页锚点、本地附件内嵌下载，或由读者主动打开的 HTTP(S) 查证链接 |

## 五种绑定

顶层仅 `{"contract":"1.0","bindings":[…]}`。无绑定可省略该文件。每项仅有 `target`、`kind`，Workbench 另需 `adapter`。选择器必须唯一：章节使用未编码 `#H2-ID`；资源使用正文原始目标（本地相对于正文解析、按真实文件和解码后的片段匹配；外链逐字匹配）。资源绑定只接受顶层独立段落中的一个链接或图片；同一目标在其他位置再次引用也造成歧义。重复、目标缺失或类型不符均阻断。

| `kind` | 目标 | 行为 |
| --- | --- | --- |
| `handout` | H2 | 至下一个 H2 的连续独立讲义，默认关闭，不入目录，独立页首链接 |
| `answers` | H2 | 默认关闭，不入目录，保留题面链接与原深链，答案只渲染一次 |
| `source` | 独立本地文件或固定来源链接 | 保留查证链接，默认关闭的源码及精确行号。把解释写在附近的可见正文 |
| `wide-figure` | 独立本地图片 | 仅限必须按原尺寸阅读的例外。显式 Wide、具名局部滚动、键盘提示及完整文字说明 |
| `workbench` | 独立本地数据链接 | 已登记领域 Adapter 和 LDS 控件；正文仍说明静态输入、预测、结果与证据边界 |

使用真实 `details/summary`。启用 JS 时深链打开目标祖先的折叠；无 JS 仍可手动展开。不要折叠主教学机制。宽幅图和工作台置于可见正文，不放入绑定的讲义或答案。

### 插图与放大

普通图无需 `render.json` 绑定。统一订单图靠资源 ID 识别，保留 `data-system-map`、图内节点和路径。以单文件中实际显示尺寸检查文字和箭头，在 696px 正文及 390、320px 视口用「原字号 × 显示宽度 ÷ viewBox 宽度」估算标签字号，目标至少 14 CSS px。过密时分段重排、换行或移出图例。放大用于看细节，默认视图仍须可读。

`wide-figure` 后必须紧跟一个完整说明各分支的文字段落，可用 Markdown 换行和强调。Builder 将这段原文保留一次，放在短图注后的原生 `details` 中，默认展开，通过 `aria-describedby` 与滚动区关联。缺少说明、仅有图片或紧接另一绑定时阻断。文字是否等价须逐图复核。显式宽幅 SVG 提供固有宽度，只有 viewBox 时取其宽度。Tab 聚焦后以左右方向键验证滚动。

页面依次内嵌共享 `styles/controls.css` 和 `diagrams/figure.css`，正文后只加载一次 `runtime/figure.js`。共享对话框提供适屏、原始尺寸、关闭和焦点返回。禁脚本时保留原图、图注及文字路径。场景和预测沿用同一组控件，工作台随容器换行，不因尺寸改变重建场景或清空预测，按钮禁用时由共享工作台接管焦点。

## MBI 领域适配与附件

- `resources` 中的 `path` 是仓库相对路径，`source_ids` 指向 `sources.json`；正文链接相对 `content.md`。只能使用声明的候选目录和 `labs/` 之内的实际文件。拒绝绝对路径、缺失文件、越界和符号链接逃逸。外链不抓取，禁止远程图片、协议相对 URL、危险 scheme。
- `content/<课号>/` 使用专业静态闸门：`sections` 逐项匹配正文 H2 的显示文字和顺序，普通可见章节覆盖 `orientation`、`mechanism`、`evidence`、`experiment`、`acceptance`，验收引用 `acceptance` 章节。必须有独立讲义、折叠答案，以及可见的统一订单图：将 SVG 登记为 `id: "order-topology", kind: "asset"`，包含[统一节点和路径 ID](../templates/lesson/README.md)，通过独立图片引用。静态闸门核对结构与 ID，不判定技术主张、图中推断、阅读效果或真实运行结果；这些仍按 T01–T14 核对。
- SVG 仅接受无主动内容的允许列表，禁止脚本、样式、事件、外部引用和 XML 外部实体；位图接受 PNG、JPEG、GIF、WebP 并检查文件签名。普通附件可下载内嵌的文本（包括 Markdown 和 SQL）、JSON、CSV、日志、PDF、ZIP 或已验证图片，不在页面执行附件。
- `source` 的声明资源关联唯一 `source-confirmed` 来源，URL 为 `<repository>/blob/<完整 commit>/<path>#L起[-L止]`（40 位 SHA-1 或 64 位 SHA-256）。附件保存该版本的完整原文件；Builder 使用本地 Git 原件核对，找不到对象时只接受经过来源复核、记录了原件 `sha256` 的附件。对不上固定原件或行范围即失败。摘要只证明字节匹配，不代替来源核查。源码窗口从完整原件按行截取，正文只需链接一次。
- `mbi.order-replay` 只消费 `kind: "experiment"`、`run_level: "L1"` 的已声明 JSON，不执行附件代码。JSON 含 `prediction: {question,options:["…"]}` 和有序 `scenarios: [{id,label,steps:[…]}]`。每场景至少两步，步骤需有 `status`（`initial`、`running`、`paused`、`wait`、`success`、`error`、`empty`、`changed`、`unknown`）和 `explanation`。可加 `metrics: [{label,value,unit}]`（值为有限数字、字符串或表示未记录的 `null`）、`diagnostic`、订单拓扑 `nodes` / `edges`（[统一节点和路径 ID](../templates/lesson/README.md)）。画布只按显式节点和有向边绘制，并保留同步或异步标记、诊断和指标。场景对照表显示各场景末步状态与解释，完整静态轨迹保留每一步。预测在首次推进或播放后锁定，末步供读者对照。输入未声明答案映射，不根据末步状态猜测预测对错。场景切换和复位清预测、停播放、回初态；复位保留场景。减少动效时仍可手动步进。无 JS 可查看静态轨迹。L2 历史真实证据和 L3 完整工程复现由作者以来源、运行状态和原件分别说明，不作为此 Adapter 的 L1 快照。

## 构建与校验

需要 Node.js 22+、Python 3.9+、Git 和 `unzip`；`npm ci` 按锁安装 Markdown 解析器和 XML 校验器。以下命令用合成夹具演示；构建自己的课件时将 `--source` 换成候选目录的 `content.md`，`--output` 换成获授权的预览文件：

```sh
node scripts/build-lesson.mjs --source samples/markdown-contract/content.md --output previews/markdown-contract.html
python3 scripts/validate-lesson.py previews/markdown-contract.html
```

[锁文件](../vendor/lds/vendor-lock.json)和同目录版本 ZIP 一并固定。当前构建以 [LDS 0.3.0 集成规范](https://github.com/linko-zhao/learning-design-system/blob/v0.3.0/docs/integration.md) 为准，先校验，再解压到构建专用目录。运行时不读相邻文件，不走 CDN。[领域规则 S6](production/domain.md#s6-构建与静态检查)给出当前构建步骤。[01A 冻结入口](acceptance/01A/README.md)记录对应的预览、校验与恢复。

```sh
node scripts/vendor/verify-vendor.mjs vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.3.0.zip
sha256sum package-lock.json vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.3.0.zip
```

LDS 0.3.0 的 `hashTarget` 只接受目录链接对应的目标。普通 H3/H4 不在目录中，直接使用上游实现会在窗口重排时失去子标题定位，接近页尾时还可能误标末章。构建时 `sectionShell` 仅扩展目标查找和当前章节 ID 映射，使用实际子标题对齐、所属 H2 高亮，继续由唯一的共享 Shell 解析 Unicode、处理断点及跟踪滚动。两处源码匹配失败即停止构建。折叠与历史焦点恢复仍由项目负责。更新或回退时同步切换锁、ZIP、生产输入清单、模板、脚本引用及校验器，复核这两处适配，重跑转换、浏览器和模型回归；历史 HTML 不重建。

Markdown 入口只允许预览：输出到本仓 `previews/` 或授权的隔离目录，不接受 `--formal` / `--replace`，不覆盖非本入口生成的现有文件。输入错误、绑定失败、坏摘要或静态检查失败非零退出且不替换上次有效预览。构建不联网；相同输入、固定依赖与资产重复生成字节一致的 UTF-8 HTML，不注入构建时间或绝对路径。

| 验证 | 入口和证据 |
| --- | --- |
| C01–C06 | `node --test scripts/test-markdown.mjs`：合成夹具语义、正文及折叠、内嵌资产、错误原子性、重复构建 |
| C07 / T12 | `node scripts/smoke-markdown.mjs <preview.html>`：真实 Chromium file:// 断网、目录/深链、320/390px/宽屏、200% 浏览器缩放、键盘、无 JS 与适用的 Workbench；按[设计清单](../design.md#9-视觉交互验收清单对应教学-t12)补充逐课复核 |
| C08 / T01–T14 | 固定候选与证据版本，实际阅读正文及独立讲义，核对统一系统定位、代码/来源、实验与解释、业务对账和 L1/L2/L3；记录通过、失败、不适用、未执行和未验证项 |

`bindings` 1.0 的兼容性以正文、锚点、绑定、映射和报错行为判定，不以 HTML 字节跨实现一致判定。改变输入语义须记录兼容影响、同步本契约并更新公共回归用例；领域 Adapter 及证据字段是本仓扩展。构建成功不等于教学、实测或发布通过。

## m2.v1 原生稿与 S3 冻结

仅供[新路](production/README.md#m2v1)显式调用。当前生产仍用上文 Source v1、旧绑定与历史解析。按[作者规范 1.0](../tools/learning-toolkit/authoring/learning-toolkit-authoring-1.0.md)交 UTF-8 `content.md` 和所需原件，可只交正文。无需作者生成 AST、元数据或表现配置。S3 使用 Python 的 markdown-it-py 3 或 4，缺包即停，不执行脚本、不转换页面。

**交接。** 冻结席在 04 核根且持锁后调用 `course_domain.candidate_files(git根Path, 课号, selection=..., current=..., authorization=..., research=...)`。依次传入 02 固定选择、同课重新核权的完整结果、原授权和根外 S2 研究设计。05 负责实际派工。[合成例](../scripts/test_m2_freeze.py)展示字段和回读。

- 研究席提供课号、main、工程基线和 citations。每条记录 ID、仓库、固定版本、路径、原件 SHA-256、行号、固定链接及保留换行的引文。本仓取完整 64 位提交并比主线的引用窗口。外部仓库另给主线内的原件路径 original 与来源凭据路径 provenance。后者为同一基线内独立的 JSON，逐字段对应 repository、revision、path、original、sha256。S3 离线核对凭据、版本、路径与字节，无法仅据本地副本证明上游真实性，S4 须独立查原始出处。源码围栏逐字对应引文，源码附件 attachment 对应原件全文。缺版本或来源错退 S2，已核引文不变而附件漏交或改字退 S3。正文中可选查证的 HTTPS 链接逐件列入 optionalLinks。本地资源另记 resources 来源与 SHA-256。
- 设计席从正文标出 teaching 的目标、条件、步骤、状态、结果、结论、答案、限制。sections 按唯一 H2 分别定位题面、答案和独立讲义。题面写出预测与静态推演，先题后答，讲义独立重述结论和限制。model 标明证据等级、预测与当期系统图。系统图使用可见的本地 SVG 或 Mermaid 围栏原文，figures 逐图标出同节静态解释。多幅 Mermaid 依出现顺序提交解释列表，图后、下一幅图前逐一核对。题面含子标题、图注、替代文本与围栏，均不得泄露答案。S3 按图片引用位置核对 SVG 可提取文字，S4 仍须查看图像像素、路径和图示语义，判断能否遮住答案独立推演。L2、L3 另核主线中观察原件的路径和摘要。S4 仍须独立遮答推演、审查讲义是否自足、查证实验来源和证据等级。
- 只有显式选择 render.json 才收增强。设计席提供 enhancement 的设计目的 purpose、依据 basis 和配置 config。按章节或既有资源唯一绑定，逐件冻结脚本、数据、样式及来源。离线静态检查仅拦截已知危险构造。脚本可访问整页，S4 必须另审代码、数据、外联风险及无脚本解法，S6 不补写配置。

**复算。** 独占 SHA-256 Git 从 main 基线生成仅增加资源的归档提交，再加根外 `.m2/manifest.json` 与 `.m2/domain.json` 生成记录提交。合成提交沿用基线时间，执行时间只查运行日志。冻结席核实归档、记录、清单 blob、全树和引用后保留 `refs/m2/<记录提交>`，不移动 HEAD、不暂存。返回 [C06](production/toolkit/integration-contract.md) origin、files、inputDigest、manifestBlob、领域证据及根身份。重启加传原结果 `frozen` 只读核对。若已建引用但未收到回执，按完全相同的输入重试，同键同物只读返回，引用冲突即停。选择、授权或根失效退 S1，事实或教学依据错退 S2，正文、资源、增强或清单变动退 S3 重冻双审。04 负责持久化与失效管理，06 负责取档与保护差分。

01A 的 SYS 原规格第 34–62 行与当前引文同字节，全文摘要不同。旧路径持原对象比引文，缺档回退全文不符即停。新路要求原件可读。两者都不能凭同一引文继承整件批准。01B 旧 42 件教学快照、33 件转换输入仍按[原取证表](production/toolkit/evidence.md)分别核验。

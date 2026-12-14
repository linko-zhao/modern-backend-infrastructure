# 公共课件构建

新 Markdown 输入使用 [Markdown → LDS 契约](../../docs/markdown-render-contract.md)，在同一 `build-lesson.mjs` 入口选择 `--source content.md`。固定 LDS 提供 Shell、样式和 Workbench 控制；MBI 保留订单领域和证据校验。

现行 Markdown 使用 Node.js 22+、Python 3.9+、Git 和 unzip，按锁执行 `npm ci`。见[生产契约](../../docs/production/README.md)及[领域命令与证据](../../docs/production/domain.md)。从同一候选重复构建隔离预览，实际页面使用完整 Chromium 运行 `node scripts/smoke-markdown.mjs <preview.html>` 并独立核查专业及视觉要求。构建器不审批内容、不发布。Markdown 不支持 `--formal` 或 `--replace`。

以下各节仅说明 V2 `lesson.json` 的模板／模型接口及旧合成回归。Markdown 沿用统一图节点和边 ID，作者无需维护第二份正文。

本目录实现 [单课教学契约](../../lesson-spec.md) 与 [Design System](../../design.md) 的公共呈现层。它不是一套新的课程，也不包含 02A 专业机制。正式课件以及课程目录仍由经授权的发布流程维护。

## 1. 职责边界

```text
design.md                  # 唯一 CSS tokens（构建期提取，不复制另一份表）
lesson-spec.md             # 教学语义和证据契约
templates/lesson/
  layout.html              # 原生 HTML 壳、导航、目录、独立内容槽
  styles/base.css          # 公共排版/布局/图/表/交互与响应式
  components/render.mjs    # 纯构建期组件（HTML + SVG），不包含领域算法
  scripts/runtime.js       # 公共 UI 生命周期（导航、步进、预测、对照）
scripts/
  build-lesson.mjs        # manifest + 本地内容 → 独立 HTML；原子写入前静态验证
  validate-lesson.py      # 静态结构、引用、资源、tokens、JS、offline CSP
  test-template.mjs       # 可重复的构建、负向验证、A/B/C 与合成模型测试
  smoke-lesson.mjs        # 真实 Chromium file://、控制、窄屏与离线检查（可选测试依赖）
samples/v2/template-demo/  # 非正式验证产物：输入及生成 index.html
```

仅运行旧 V2 JSON 构建和静态验证需要 Node.js 22+ 与 Python 3.9+，无需安装 npm 包、运行服务器或使用前端框架。浏览器 smoke 使用单独的 Playwright 测试依赖；生成产物不包含它。只构建受信任的本仓课程源码（model.js 在构建期会于 VM 中核对注册，VM 不是不可信代码沙箱）。

## 2. 从合成回归夹具开始

`template-demo` 是当前 builder 的确定性回归输入，不是当前轮课件或发布入口；`archive/2026-12-14/` 另存其固定基线副本。以下命令只重建并核对合成夹具；新课必须使用经授权的独立源和目标路径。

在仓库根目录运行：

```sh
node scripts/build-lesson.mjs \
  --source samples/v2/template-demo/lesson.json \
  --output samples/v2/template-demo/index.html

python3 scripts/validate-lesson.py samples/v2/template-demo/index.html
node scripts/test-template.mjs
node scripts/verify-design-tokens.cjs
```

打开 `samples/v2/template-demo/index.html` 的 file:// 路径（无需网站服务器）。样例名称、标记和页脚均注明非正式课件，不计入当前发布。独立下载 HTML 后所有教学及交互数据都在文件内；「课程目录」链接指向当前目录，不是离线学习依赖。

## 3. 内容输入契约

每个 lesson 源目录含一个 UTF-8 `lesson.json`、正文/讲义静态 HTML 片段、可选领域模型 JS、源码或原始证据文件。全部引用必须位于源目录内；不能使用绝对路径或越界读取。内容片段不得包含 script/style、外部资源或事件属性。明确选择用户主动查阅的 HTTP(S) 来源链接，保留版本与证据元数据。代码文件以转义文本内嵌在默认关闭的源码区域。

manifest：

| 字段 | 含义 |
|---|---|
| schemaVersion | 当前为 1 |
| meta.id, type, title, intro, preview | 课号、A/B/C、问题、简短导读与是否预览。正式课 ID 如 02B，必须与课型及路径对应 |
| meta.duration, meta.knowledge | 可选已确认的总学习时长与知识域；没有依据时省略（不以讲义时长代替） |
| sections | 按实际教学阅读顺序提供任意数量章节，唯一 ASCII id、title、roles 数组、blocks 数组 |
| models | 按需列出领域 JavaScript 相对文件路径 |
| handout | 独立讲义的 file、实际 duration；始终默认关闭及独立导航 |

`roles` 是教学语义，不是固定 7 张卡/7 个标题：guide / system / mechanism / experiment / implementation / verification / review；覆盖七种职责即可。一个章节可承担多个角色，也可在多处重复一个角色。内容顺序由作者按认知链安排；每个 section 必须显式声明 `tocLabel`（一级短名称，独立于正文 title）或者 `tocParent`（所属一级 ID，紧跟该组，可连续多节），二选一。仅一级条目按源顺序生成；所有 section ID、正文 H3 ID 继续支持深链接，子节高亮所属一级，不再使用 data-toc。讲义保留顶部快捷入口（不进入章节目录）。Header 仅课号、返回、讲义、真实相邻课与目录开关；Hero 单独显示课型、标题、引入与已有元信息，预览弱提示仅在 Hero。阶段/组件取现有 course-catalog；相邻课按 A/B/C 自然顺序，只链接存在且 ID/发布域匹配的 V2 产物，正式课还须在 published-lessons 登记；预览不引用正式 V1。用户可使用无 JS 的锚点；A 重点机制，B 重点证据/实验，C 重点比较/迁移。构建器校验存在性，不能证明内容深度或事实，课程仍按 T01–T14 进行独立专业审查。

### 可组合 block

| type | 主要输入 | 公共呈现 |
|---|---|---|
| html | file | 连续阅读栏；作者用 h3/h4、p、ul、table 等语义 HTML（章节标题由壳生成；不要再写 h1） |
| system-map | caption、activeNodes/activeEdges | 统一订单图、路径突出、同步/异步、当前/背景；窄屏和辅助技术有相同文字路径 |
| flow | caption、nodes[{name, detail, status, relation?}] | 局部流程/对象状态；状态 idle/active/wait/error/success；手机顺序重排 |
| note | tone、title、text | theory / architecture / practice / warning / extension 局部提示 |
| source | title、evidenceId、status、location、file?、codeFile?、links? [{label,url}] | 默认关闭的源码及版本证据；核心对象/方法解释放 html 正文 |
| evidence | level、status、evidenceId、summary、fields[{label,value}]、file? | L1/L2/L3 与状态、来源字段、可选内嵌原始说明；只负责展示，不能认证数据真实性 |
| workbench | id、model、title、goal、assumptions、guideScenario、scenarios、parameters、prediction、predictionOptions?、intervalMs? | 默认引导，图解/证据、步进、播放/暂停、复位、自由实验、参数折叠、终态对照 |
| review | questions[{question, answer 或 answerFile}] | 题干可见，答案默认关闭、键盘揭晓 |

统一图节点 ID：`client,envoy,api,mysql,cache,publisher,kafka,worker`；边 ID：`client-envoy,envoy-api,api-mysql,api-cache,mysql-publisher,publisher-kafka,kafka-worker,worker-cache`。选中的边自动突出其端点，不表示实际部署。控制面与专题路径由相关课的局部图、文字说明提供，不能用此示意替代真实拓扑。必要的专业图可在静态 HTML 中内嵌 SVG，或由领域模型的可选 render 生成。

### 领域模型接口

```js
window.MBILesson.register("my-model", {
  build({scenario, params, mode}) {
    // 纯领域函数：根据场景、参数产生 1–10000 个快照。
    // 不依赖 DOM，mode 不应改变相同参数的领域语义。
    return [{
      title: "初始状态",
      description: "先预测再观察",
      state: "unknown", // unknown | running | wait | success | error
      modelTime: "0 ms", // 可选，实际模型单位；不是播放时间
      metrics: [{label:"在途",value:0,unit:"条"}],
      observation: "示例观测",
      // 可附领域专用 JSON 字段，传给当前绘制/预测函数。
    }];
  },
  render(host, snapshot) {
    // 可选：创建领域专用 SVG/DOM，只读取当前快照；host 已清空。
    // 使用 textContent 与节点 API，不要在这里管理定时器/获取网络。
  },
  judge(prediction, snapshot, config) {
    // 可选：仅在最后一步调用；返回自然语言证据、原因与反馈。
    return "请对照本轮指标说明原因。";
  }
});
```

指标 value 为有限数字、字符串或 null（无记录）；必须带实际单位/口径。场景预设 `{id,label,description,guided,params}`；每个参数 `{id,label,unit,options:[{value,label}]}`；每个预设提供全部参数且值需与 option 相符；guideScenario 必须是 guided 场景。引导只暴露标记 guided 的场景；自由模式开放全部场景和折叠高级参数。切模式复位当前运行、回引导加载默认预设；参数或场景变更清预测并保留暂存组，普通复位保留参数/预测/暂存。说明明确可见。领域 render 只写入传入的 canvas 容器；不得复用公共 UI 的 `data-player-status`、`data-action`、`data-mode`、`data-param` 等控制选择器。局部图可使用 `data-status`。模型与 UI 的执行边界由此保持，不将特定队列算法、数据模式或 02A 业务统计封进共用运行时。

## 4. V2 JSON 构建与发布安全边界

- 构建器从 design.md 读取唯一 canonical :root，将 CSS、公共 JS、领域 JS 与必要图/数据/讲义内嵌；输出 CSP 禁止外部运行时资源及连接。无 JS 仍可读正文和原生折叠。
- 构建前验证输入、输出课号与目标路径，写临时文件并静态验证后移到目标路径。预览可重复构建；拒绝替换非本构建器生成的文件，带 `data-legacy-archive="2026-12-14"` 的正式课占位页除外。只有 meta.preview=false 且明确 --formal 时才可生成正式路径，已生成的正式文件须另有 --replace 才能覆盖。CLI 参数本身不代表获得发布授权。
- 输出不得为仓库根 index.html，工具不更新 published-lessons、不推送/部署/开启自动化。只有经授权的新正式课发布才同步根索引。归档 02A 样板和 demo 只用于历史阅读与回归，不能作为当前轮预览或发布计数。

## 5. V2 JSON 校验与实际浏览器

静态验证器检查生成标记、UTF-8/zh-CN、单 h1/main、语义角色、统一定位图、闭合讲义/答案/源码/高级参数默认状态、ID/本地引用、资源与外部请求 API、嵌入 JSON、JavaScript 语法、CSP 和 canonical token block。它不是完整 HTML5 或可访问性合规测试；不判断业务技术结论或全部未来动态资源行为。

本地真实浏览器 smoke（测试依赖可放临时目录，运行课件不要求 npm）：

```sh
PW_DIR="$(mktemp -d)"
npm install --prefix "$PW_DIR" --no-audit --no-fund playwright-core@1.56.1
export MBI_PLAYWRIGHT_MODULE="$PW_DIR/node_modules/playwright-core"
export PLAYWRIGHT_BROWSERS_PATH="$PW_DIR/browsers"
"$PW_DIR/node_modules/.bin/playwright-core" install chromium --only-shell
node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo
```

可用 `MBI_BROWSER_EXECUTABLE` 选择兼容 Chromium 浏览器路径，`MBI_SCREENSHOT_DIR` 保留桌面和手机截图。脚本在真实 Chromium context 中禁用网络、从 file:// 打开，检查无外部请求/页面错误、步进/播放/复位、模式与预测、参数/对照、目录和折叠、键盘、390/320px、200% 根字号、reduced motion、无 JS 阅读。--demo 执行本合成模型的具体对照流程；正式课/样板须额外按其真实数据与回归清单补验专业逻辑、交互、导入/导出、视觉及 AA 完整要求。

Markdown 的 Chromium 验收使用同样的 Playwright 环境变量，另安装完整 Chromium（`playwright-core install chromium`，不加 `--only-shell`）以执行真实 200% 页面缩放；入口见[构建与校验](../../docs/markdown-render-contract.md#构建与校验)。

GitHub Actions 的 V2 lesson template verification 仅对指定公共模板/构建/校验/验证样例文件变化或手动触发运行，不生成、发布正式课，也不是每日课程自动任务。浏览器截图是验证工件，不加入课程目录。

## 6. 扩展

先依 lesson-spec 研究专业机制与证据，再编写 manifest、内容片段和模型，使用系统图/flow/evidence/source/review 组件组合。不适用实时模型的 B/C 课可以使用静态证据和交互揭晓结构，不设置 models 或 workbench；保留七种语义职责并解释为何无播放。公共 UI 与域模型分别测试；需要新的通用能力时以明确后续课需求增量扩展，避免全能模型。不得把实际运行、源码确认或 L2/L3 证据从合成模板中推断出来。

### 02A 扩展的可选通用接口（#8）

为保留旧模型的多预测、当前请求明细、单变量差值及 Markdown 复习卡，模板增加非强制能力，不改变旧 manifest 的单问题契约：

- workbench 的 `predictions:[{id, question, options:string[], optional?:boolean}]`：有数组时 `judge` 收到 ID→选择值对象（无则仍为原字符串）；可选问题默认折叠。场景/参数变化清空全部预测。终态揭晓可只依赖当前快照，第四个可选参数为已暂存轮次。
- `detailTitle` 启用默认收起的当前记录面板；`renderDetails(host,snapshot)` 只读当前快照、只在展开时绘制，组件保留展开状态，不改变播放。
- `compare(saved,current)` 可补充领域口径的差值及反例，只有两轮均结算才调用。结构为 `{config,snapshot,prediction?}`，不修改模型。
- `reflection` block：`{workbench,filename,checks}`，三个控件区为自检、个人反证和真实运行引用；模型 `reviewText({config,snapshot,complete,prediction,saved,checks,note,run})` 返回 Markdown 字符串，用户点击后本地下载、无网络，不认证手填引用。领域格式由模型负责，不将订单统计写入公共运行时。

样板专用的构建和回归命令见 [02A source README](../../archive/2026-12-14/samples/v2/week-02/02a-source/README.md)，浏览器 smoke 使用 `--02a`。结构化 lane、resource、slot 和 meter 图示使用共同 token，不复制配色表。

### 阅读版式与宽表（#11）

宽屏时目录独立定位在视口中心轴左侧，宽 14.5rem、安全间隔至少 2.5rem；正文、Hero、讲义、图表和工作台始终以视口中心为共同水平中心轴，收起仅释放宽度。常规外框 100rem，展开目录对称安全定位外框可达 108rem；1200/1280px 自动收窄主区而非偏移。目录字号 14px、行高 22px、最小高度 38px、间距 4px、横向内边距 12px、圆角 6px（均按 rem 实现）；中窄屏/粗指针目标至少 44px，长标题自然换行；当前项以灰底、边线与字重标识，不使用下划线（正文链接仍保留）。正文最大 48rem、讲义 40rem、宽幅 70rem，正文 16px/1.8、段间 16px；直接宽表及显式 data-layout="wide" 的复杂 figure 扩展到主区可用宽，普通图留在阅读栏；普通正文不强制卡片化。表格放入 `<div class="table-scroll" role="region" tabindex="0" aria-label="具体表名，可横向滚动">`，使用原生表头和单元格；可为长解释表设置 `data-table-kind="prose"`，列宽与可见横向滚动提示由公共 CSS 提供。代码使用带可访问名称与 tabindex 的 pre。无需修改领域模型或额外运行时，禁止把内容压成逐字换行或让整个页面横向滚动。

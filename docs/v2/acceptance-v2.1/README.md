# V2.1 样板综合验收（Issue #13）

日期：2026-12-07。基线：`092aaba2e84676c0ee1c59c926ac8b4f3d140a1e51965eba8e4952a9923a78f4`（#12 最终 main）；V2 对照基线：`ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d`（#9）。验收对象仅为公共模板、`samples/v2/template-demo/` 和独立 `samples/v2/week-02/02a.html`，未迁移或新增正式课。

## 1. 实际环境与证据

本机：Linux WSL2、Node.js 26.8.1、Python 3.14.4、Playwright-core 1.65.2、Chromium Headless Shell 159.0.8154.6。所有课件交互均从真实 `file://` 页面在 `offline: true` context 执行；无 HTTP 外部请求、失败资源、pageerror 或 console error。仓库建议的 Playwright-core 1.56.1 不认识本机 Ubuntu 26.04，故仅临时测试依赖升级到 1.65.2；课件没有新增运行时依赖。

- [环境](environment.txt) · [基线与 SHA256](baseline-check.json)。
- 原始命令输出：[静态、模型和证据](logs/)，包括首次浏览器依赖缺失、安装修正、红色缺陷和最终重测；未把未运行项记为通过。
- 原始几何：[导航](navigation/navigation-check.json) · [阅读版式](reading-layout/reading-layout-check.json) · [发布/对比度/缩放](release/release-check.json)。
- #9 实际 artifact `16020222106` 的对照样本：[桌面工作台](baseline-v2/workbench-current.png) · [移动工作台](baseline-v2/mobile-workbench.png) · [release JSON](baseline-v2/release-check.json)。

远端触发提交 [`a5c50c931f95c46f0d4c929daddf098c6d03cead4bcc18a87d88f69170c21317`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/a5c50c931f95c46f0d4c929daddf098c6d03cead4bcc18a87d88f69170c21317) 的 [CI 47774698178](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47774698178) / job `146479072904` 结论 **success**（2026-12-07 07:48 UTC 完成）。runner 核对 checkout 等于触发 SHA；Ubuntu 24.04、Node 22、Python 3.12、Playwright-core 1.56.1、Chromium 141.0.7390.37，全部静态、模型及五组浏览器步骤通过。[截图 artifact 16039827197](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47774698178/artifacts/16039827197)，11,979,978 bytes，保留至 2026-12-14 07:48 UTC。GitHub 仅附 Node 20 actions 弃用提示，不影响结论；本任务未改自动化。

审查修正及 design.md 状态提交 `c6cb5c5d994aab11006e681b60976c34db58a921fcd7f1c658181a031bccf97e` 已核对为当时 `origin/main`；最终 [CI 47775295816](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47775295816) / job `146481008675` 同样 **success**，[artifact 16039268380](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47775295816/artifacts/16039268380)。实际访问 [在线目录](https://linko-zhao.github.io/modern-backend-infrastructure/) 和 [02A V2](https://linko-zhao.github.io/modern-backend-infrastructure/samples/v2/week-02/02a.html)，二者均与本地文件字节一致；02A 为 196117 bytes，SHA256 `94b3f1c866a147e22285e7e455e54869f5fffc7bd2c9a028886b4f743de7a423`。原始远端结果见 [remote-check.json](remote-check.json)。

## 2. D01–D10 实际结果

| ID | 结果 | 实际依据 |
|---|---|---|
| D01 Tokens | **通过** | `verify-design-tokens`：25 固定色逐项相等，159 个允许对比组合及 15 个受限组合通过；两份成品构建前静态验证 canonical token block。 |
| D02 视觉层级 | **通过（截图复核范围）** | 复核 [桌面机制](reading-layout/desktop-mechanism.png)、[宽图](reading-layout/desktop-wide-figure.png)、[工作台](02a/workbench-step-after.png) 和 [390px](navigation/header-hero-390.png)：无大 Banner/渐变/嵌套卡，Hero 与 Header 分离，机制标题和正文可见，中性主操作及功能色沿用 token。 |
| D03 布局 | **通过** | 实测 1280/1440/1600/1920/2560 展开与收起，及 1600/1440/1200/1199/768/767/390/320 导航；无全页横溢，宽表/代码仅局部滚动。桌面 Header 53px、白底、1px 底边、无阴影。当前 demo/02A 没有有效相邻课，顶部/底部均不生成；相邻课有效路径由 `test-template` 的真实临时文件 fixture 验证，不冒充当前样板存在该入口。 |
| D04 控件与语义 | **通过；修复 1 项后复验** | 8 个一级章及 5 个旧子节锚点、唯一 `aria-current`、父章映射、初始 hash、前进/后退、反向/快速滚动、讲义、目录收纳/Esc、Tab/Shift+Tab、Enter/Space 均通过。live resize 原缺陷见 §5；修复后 1199/768/767/390/320/1440 连续切换仍定位 `#redis`/`cache`，history 保持 29。 |
| D05 图/证据 | **通过（所测图及内容）** | 实际复核 D1–D6 的标题、节点、状态、所有权/异步标签和正文解释；发布 smoke 对可见 system SVG 的 16 个文字/边/框及最终颜色计算对比度，无失败。L1 模型、L2 局部实测/公开案例和缺失字段仍分开标注。 |
| D06 工作台 | **通过** | 预测→唯一控制区→画布/关键快照→解释→对照/详情/进阶；4 个步进按钮仅一套。9 引导场景、自由模式、144 配置、2216 快照、上一/下一、播放/暂停、复位、参数、预测揭晓、跨轮暂存/清除、100 条明细、哨兵、终态停止、页面隐藏事件及两种导出通过。 |
| D07 讲义/源码/自测 | **通过** | 讲义、源码、答案、进阶默认关闭；顶部讲义入口不占目录项，键盘打开/关闭、无 JS 阅读、答案揭晓和诊断卡下载通过。工作台状态不因讲义/折叠改变。 |
| D08 AA/可读性 | **通过限定范围** | 最终 DOM 所测普通文字最低 **4.814:1**、必要非文字 **3.940:1**，目录预览最低 7.123:1；正文链接有非颜色提示，焦点轮廓至少 2px。Header、窄屏目录及所有被测可见工作台 button/select/summary 最小目标均为 **44px**。320px + 32px 根字号和 Chromium 200% 缩放等效视口均无全页横溢。非完整 WCAG 认证。 |
| D09 离线 | **通过** | demo/02A 均在断网 `file://` 完成主流程；无 JS 时正文、原生目录、讲义、宽表可读。目录预览可 file:// 导航，同源 HTTP 实际下载文件名 `02a-v2.html` 且字节与样板一致。 |
| D10 教学契约 | **通过（保留性复核）** | 对照 #9 T01–T14 逐项复核现有源内容；#9 后 02A source 的差异是机制标签从段内 strong 提升为 H3、稳定 ID、显式 toc 元数据、宽表/宽图语义及构建 UTF-8 处理，教学事实、证据和模型数值未改。本轮仅公共运行时/验收脚本及确定性产物变化。正式边界见 §6。 |

## 3. N01–N06 专项结果

| ID | 结果与增量证据 |
|---|---|
| N01 粘性导航与长目录 | **通过**。逐章中部、末尾及反向滚动通过。1440×500 时目录实际高 367px、内部溢出，`scrollTop=37` 后末章当前项完整可见；手动目录滚动不改变正文 `scrollY`。1600/1440/1200 顶栏 53px，目录在顶栏下 16px；1440×260 和 320px/200% 字体取消 sticky。 |
| N02 当前锚点与历史 | **通过；修复后复验**。所有一级章、旧 H3/证据锚点、讲义、末章、快速滚动及 live resize 均唯一高亮；滚动不改 hash、不增加 history。新增 stale-hash 保护：滚离 `#redis` 至工作台后 resize，仍高亮 `experiment`，不跳回旧锚点。 |
| N03 响应式与键盘 | **通过**。断点两侧及 390/320 的中部目录入口、选择后收纳、Esc 焦点返回、原生键盘、reduced-motion、无重复可聚焦菜单均通过。另以 CDP `Emulation.setDeviceMetricsOverride` 实测 1440×900 物理像素、DPR 2 对应 **720×450 CSS px**，页面 `scrollWidth=720`，步进可操作；这是 Chromium 缩放等效，不声称操作了浏览器 UI 缩放手势。 |
| N04 阅读版式 | **通过**。目录 14.5rem/232px，最小安全间距 40px；正文最大 48rem/768px，讲义 40rem/640px，宽幅 70rem/1120px。中心轴见下表；普通图、D3/D4 宽图、五列以上宽表、Hero、讲义及工作台同轴。目录 14/22/38px、4px 间隔、12px 横 padding、6px 圆角，当前项无下划线，灰底/边线/焦点可辨。 |
| N05 实验操作 | **通过**。1440 展开时工作台 832px 单栏，1600 展开 992px 双栏，1920/2560 为 1120px 双栏；390/320 单栏。步进/播放/参数反馈几何稳定，长详情可返回同一控制区。模型与真实证据边界、统计分母、导出内容和原场景数值均回归。 |
| N06 产物与发布边界 | **通过（本地、GitHub Actions 与 Pages）**。demo/02A 由公共构建器确定性重建；指定七类静态/模型脚本及五组真实浏览器脚本通过。正式基线字节对比、4/96、预览与同源下载见 §6；两次实际 CI、最终 main 和在线字节证据见 §1 及 `remote-check.json`。 |

### 宽屏共同中心轴

| 视口 CSS px | 展开中心 px | 收起中心 px | 正文宽 px | 工作台宽 px | 最小可见工作台目标 px |
|---:|---:|---:|---:|---:|---:|
|1200|600|600|592（收起 768）|592|44|
|1280|640|640|672（收起 768）|672|44|
|1440|720|720|768|832|44|
|1600|800|800|768|992|44|
|1920|960|960|768|1120|44|
|2560|1280|1280|768|1120|44|

原始值及每个控件尺寸见 [reading-layout-check.json](reading-layout/reading-layout-check.json)。1920/2560 最终截图：[1920 展开](reading-layout/desktop-1920.png) / [收起](reading-layout/desktop-1920-collapsed.png)、[2560 展开](reading-layout/desktop-2560.png) / [收起](reading-layout/desktop-2560-collapsed.png)。

## 4. 相对 #9 真实截图的关键差异

| 项目 | #9 Chromium 141 | 本轮 Chromium 159 |
|---|---|---|
| 目录与 Header | 多层目录，Header 含重复章节/状态信息 | 仅 8 个一级教学章；Header 53px，仅真实导航/讲义/目录入口，Hero 承担标题和元信息 |
| 宽屏布局 | 1440/1200 主区宽 1144/904px，目录与正文组合布局 | 1440/1200 主区宽 832/592px；正文自身固定于视口中心，目录独立左置，1920/2560 不继续拉长正文 |
| 工作台 | 桌面和移动截图均显示步进控制位于长画布/指标之后 | 控制区在画布前，步骤/时间/状态同栏；详情后提供返回控制链接，桌面足够宽时图与关键快照双栏 |
| 阅读与证据 | 宽表/代码和机制标签已有基础语义 | 一级目录、旧子节深链、H3 机制标签、宽表/复杂图和局部键盘滚动形成统一契约 |
| 对比度 | 最低文字 4.814:1、必要非文字 3.940:1 | 数值相同，无对比度回退；新增目标尺寸、缩放及更多折叠态检查 |

对照不是像素相等测试：Chromium 版本和布局契约均变化。两版截图确认教学图、正文、证据与模型内容仍在，差异限于导航/阅读/操作布局。

## 5. 失败、修正与重测

1. **环境失败**：首次五组浏览器命令均因本机没有 `playwright-core` 失败；随后 1.56.1 不支持 Ubuntu 26.04。按仓库隔离依赖方式安装 1.65.2 / Chromium 159 后重跑，非页面通过或页面缺陷。
2. **真实红色缺陷**：新增 live resize 后，`#redis` 从 1440 跨断点时目标顶位置变为负值；767px 红色证据为 `top=-220.59375`、`headerBottom=53`。根因是 resize 只测量/高亮，浏览器滚动锚定又改变旧 y，未重定位仍在使用的显式 hash。[红色 JSON/截图](failures/live-resize-767.json)。
3. **最小修复**：`runtime.js` 仅对仍存在 `requested` 的显式 hash 复用既有 `followHistory → go`；普通滚动会清除 `requested`，所以旧 hash 不会在 resize 时拉回正文。跨断点不再无条件清除该请求，未增加新导航状态或改变焦点策略。红色断言中的 `focus:false` 是初始 deep link 不主动聚焦的既有行为，不是本次修复目标。
4. **重测**：原 live resize 全序列、stale-hash 反向保护、全部原导航/布局/实验回归通过。生成的 demo/02A 由模板重建，没有手改 HTML。
5. **独立审查修正**：Spec 无发现；Standards 指出 `logs/build-hashes-{before,after}.txt` 仍是修复前首次构建的历史哈希，容易与最终产物混淆。已用最终源重建、重记两份 SHA256 并执行字节比较；最终值与 `baseline-check.json` 一致。其余 Standards 无发现。

## 6. 基线与发布边界

`git diff --name-only ffdd31f -- lessons labs curriculum-roadmap.md knowledge-map.md index.html` 为空；[baseline-check.json](baseline-check.json) 保存结果。正式进度 **4/96**，两段 JSON SHA256 与 #9 一致：

- `published-lessons`：`51a82ffde649c49b3e1bd9c0e5e0469260a89e7084279fea6f701847f7b6157d`
- `course-catalog`：`ae13f2cf43f733d1f72a2d2d43191ec6c7266744b2967731cbef2a98bfe7216f`

`test-release-index` 验证 32 周/96 课、4 个正式 h1/路径、最新正式 02A 原版及独立预览/下载入口。当前 02A V2 为 196117 bytes；SHA256 以最终 [baseline-check.json](baseline-check.json) 为准。本轮 `.github/workflows` 无差异，不恢复自动日更、不新增正式发布。

## 7. 执行命令与截图索引

实际执行且通过：

```sh
node scripts/build-lesson.mjs --source samples/v2/template-demo/lesson.json --output samples/v2/template-demo/index.html
python3 -B samples/v2/week-02/02a-source/prepare.py
node scripts/build-lesson.mjs --source samples/v2/week-02/02a-source/lesson.json --output samples/v2/week-02/02a.html
node docs/v2/audit/verify-design-tokens.cjs
node docs/v2/audit/verify-models.cjs
node scripts/test-template.mjs
python3 scripts/validate-lesson.py samples/v2/template-demo/index.html
python3 scripts/validate-lesson.py samples/v2/week-02/02a.html
node scripts/test-02a.mjs
python3 -B docs/v2/02a/evidence/test-evidence.py
python3 scripts/test-release-index.py
node scripts/smoke-navigation.mjs
node scripts/smoke-reading-layout.mjs
node scripts/smoke-v2-release.mjs
node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo
node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a
```

浏览器脚本使用对应 `MBI_SCREENSHOT_DIR=docs/v2/acceptance-v2.1/{navigation,reading-layout,release,demo,02a}` 保留证据。关键截图：[长页中部](navigation/desktop-reading-middle.png) · [旧子节深链](navigation/desktop-deep-link.png) · [移动目录](navigation/mobile-directory-open.png) · [键盘焦点](release/keyboard-focus.png) · [200% 缩放等效](release/browser-zoom-200.png) · [320px/200% 字体](reading-layout/workbench-font-200.png) · [步骤前](02a/workbench-step-before.png) / [步骤后](02a/workbench-step-after.png) · [移动实验](02a/mobile-workbench.png)。

## 8. 未验证边界

- Safari、Firefox、其他 Chromium 版本组合、真实读屏/全部辅助技术、完整 WCAG AA 认证未验证；计算对比度排除禁用控件、装饰边框、原生内部样式及冗余 meter，不扩大结论。
- 200% 浏览器缩放使用 CDP 等效 CSS 视口/DPR；另有真实 32px 根字号检查，但未操作系统级显示缩放或浏览器 UI 手势。
- 页面隐藏通过受控 `document.hidden` + 真实 `visibilitychange` 处理器验证，不是真实 OS 后台切换。
- 未重跑本机 Docker、完整 W02 POOL/IO/SLOW/SLOW-IO、MySQL 订单真值对账、上游测试或真实 CPU 采样；#7 的 Redis 3544 PING 归档和 Valkey 公开案例仍是原证据边界。
- 当前两份样板无有效相邻课，实际相邻课按钮为不适用；只验证构建器对真实 fixture 路径的生成/拒绝逻辑。

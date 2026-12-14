# MBI 原版 I15、I16 独立复现与裁定

**两项均触及 S7 硬门禁，建议按 P1 开放处理。** 问题包中两项原始等级均为 P2，应保留原始记录和本次裁定理由。I15 破坏历史返回后的键盘阅读次序，且实际可操作其他章节的屏外控件。I16 的粘性顶栏完全盖住键盘焦点，普通反向 Tab 也能触发。该版不能以残留 P2 放行。

依据为生产契约 README「判定与有限整改」、records「派工、报告与检查」、domain「S7 页面验收」，以及 design.md §8.2、D04、D08。§8.2 明确要求 Tab 顺序跟随阅读顺序、粘性元素不遮挡焦点。D04 覆盖锚点、历史和焦点遮挡，D08 要求焦点可见及实际键盘路径检查。这是项目验收裁定，未作整页 WCAG 认证。

## 样本与方法

- 问题仅取自 `/workspace/work/runs/mbi-20261214/tasks/functional-9d503e1b54d9/packet.json` 的 issues 中 I15、I16。未读各席报告、整改记录或探针。
- 原件为同一运行下 `tasks/build-52e432e54f26/artifacts/preview.html`。独立单文件目录 `/workspace/work/adjudication/page/`。原件和副本 SHA-256 均为 `3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec`，运行后 cmp 相同。
- 按 mbi-browser.txt 指定完整 Chromium 151.0.7922.34，Playwright 离线上下文，独立载入 `file:///workspace/work/adjudication/page/preview.html`，每个情景新建上下文。普通缩放，CSS 视口高度 900。实际按键、滚轮、目录点击、浏览器前进后退及刷新。无替换 HTML、注入样式或脚本移动焦点。以 DOM 读数、命中测试、操作结果与视窗 PNG 交叉核对。下列文件均在 `/workspace/work/adjudication/`。
- 这是二项争议的只读核查，未重做全套 S7，未修改仓库、运行或状态。所述级别是本次建议，未写回原记录。

## I15 · 手动滚离后切章，再返回

1. 1440 宽，从目录点击首章、两条时间线，后退再前进。滚轮下移 410，位置由 2792 到 3202。目录转源码与证据，后退。时间线和目录当前项均恢复，位置 3202，但焦点仍在源码标题，视窗相对 y=5184.47。鼠标路径中该 H2 的 `:focus-visible` 为假，按 Space 只翻页。直接 Tab 跳至来源索引，位置变为 8000，越过时间线图及工作台。对比 [返回](../adjudication/I15-1440-restored.png) 与 [Tab 后](../adjudication/I15-1440-nexttab.png)，见 I15-1440.json、I15space-1440.json。
2. **后退前仅增加 Shift+Tab**，使讲义摘要获得可见焦点（y=99.47–143.47）。后退到 3202 后，焦点仍是讲义摘要，y=5091.47–5135.47，`:focus-visible=true`。连续两次 Space 将讲义 open 从 false 切到 true 再回 false。源码标题相对 y 从 5184.47 到 7489.69 再返回，视窗始终停在 3202。三个真实截图 restored、opened、closed 的 SHA-256 完全相同，均为 `aa9ed21908b79a90f7b8d759fde5c3c18c65da15aeca3379f22e67d20ff38e43`。见 I15toggle-1440.json、[切章后](../adjudication/I15toggle-1440-summary.png)、[返回并按 Space](../adjudication/I15toggle-1440-opened.png)。
3. 另一路在源码标题处按 Tab 至来源索引，再后退。焦点 y=5237.06，仍匹配 `:focus-visible`。按 Enter 触发浏览器下载事件，建议文件名为 sources.json，见 I15link-1440.json 的 events 和 restored、enter 步骤。
4. **对照**。仅移除 410 滚动，后退焦点回到时间线 H2，Tab 到本图；后退前加 Shift+Tab 的对照中，后退后 Space 正常翻页，讲义持续关闭。仅滚动 410 不切章直接 Tab 也到本图。另以十次 ArrowDown 滚动 400、跳源码再后退，同样保留远处标题焦点。见 I15control-1440、I15controltoggle-1440、I15basic-1440、I15arrow-1440 各 JSON。

原版 L1147–1159 中，手动续读位置与记录的锚点位置不符时提前返回，跳过焦点处理。单次手动滚动移走标题本身不足以判失败。决定性证据是跨章返回完成后另一章控件仍接收键盘操作，导致跳读及无可见反馈的激活。应将保留阅读位置与清理旧焦点分开，避免覆盖读者新移动的焦点，复验图附近 Tab 连贯及不会激活已离开的章节。

## I16 · 窄屏前进与反向 Tab

打开 #参考答案 → #源码与证据 → 刷新 → 后退 → Tab 至讲义摘要 → 前进。第二步改点目录也复现。顶栏为 sticky，实测覆盖 y=0–65。前进后活动元素仍为讲义 summary，匹配 `:focus-visible`，轮廓 2px 实线，外偏移 3px。下表为视窗坐标，单位 CSS px。

| 宽度 | 前进前摘要 | 前进后摘要 | 源码 H2 顶端 | Tab 至来源后 Shift+Tab 回摘要 |
| --- | --- | --- | --- | --- |
| 320 | 427.58–471.58 | −12.42–31.58 | 80.58 | −0.42–43.58 |
| 390 | 427.70–471.70 | −12.30–31.70 | 80.70 | −0.30–43.70 |

摘要连同外轮廓完全不可见。中心和下沿位置的 elementFromPoint 命中页头内元素。按 Space 前后 hash 都是 #源码与证据，scrollY 分别维持 15469、13372，讲义 open 真实切换，屏中源码被讲义替换。再次 Space 收起。Tab 能到来源索引，Shift+Tab 则再度隐藏焦点。直接打开 #源码与证据 → Tab → Shift+Tab 也会完全遮挡讲义，Space 可展开。此简化路径没有前进后退，应单独回归。

见 I16、I16space、I16toc、simple 各自的 -320.json 和 -390.json。核图示例为 [原可见焦点](../adjudication/I16-320-tab.png)、[前进](../adjudication/I16-320-forward.png)、[390 宽前进](../adjudication/I16space-390-forward.png)、[Space 后](../adjudication/I16space-390-space.png)、[Tab](../adjudication/I16-390-nexttab.png)、[Shift+Tab](../adjudication/I16-390-reverse.png)。

L1154–1159 只检测控件是否完全越出视口，未计 L157–163 的粘性顶栏。普通反向 Tab 也需为讲义等焦点目标留出顶栏及轮廓空间。验收须以可见的实际活动元素和真实激活对象为准。

## 证据索引与处置

在上述证据目录执行的命令如下。三次执行均返回 0，代表探针正常跑完。合并输出及退出码分别为 original、more、toggle 的 .log 和 .exit，原始指标、PNG、脚本及摘要见 sha256sums.txt。

```sh
node focus.cjs I15/1440,I16/390,I16/320 I15control/1440,I16space/390,I16space/320 I16toc/390,I16toc/320,I15space/1440
node more.cjs I15link/1440,I15basic/1440,I15arrow/1440 simple/390,simple/320
node toggle.cjs I15toggle/1440,I15controltoggle/1440
```

两问题定位在页面导航及呈现层。按授权和页面预算处理，禁止直接修改产物。若仍有可写预算，修正后重新构建并由新双席完整复验。若对应预算用尽或缺少修复权限，按生产契约阻断。

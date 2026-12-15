# 01A 无 JS 键盘焦点专项仲裁

**S7 硬门禁失败，建议 P1，归呈现层 page-fix。** 无 JS 仍能读讲义，但从页首进入讲义后，反向遍历到原生开关会完全看不见焦点。此时按空格会收起正在读的讲义。旧版与当前版均复现。旧版存在相同问题不能豁免当前页面。此为独立只读复现，未查阅席位报告，未改仓库、产物或运行记录，未执行完整 S7。

## 对象及方法

2026-12-15 UTC，Node v24.22.3、Playwright Core 1.56.1、完整 Chromium 151.0.7922.34 可执行文件的无头模式，默认缩放、DPR 1。逐版本复制到各自只含一个 HTML 的目录，原件和副本 cmp 相同。完整路径和摘要见 [inputs.sha256](noscript/inputs.sha256)。

- 当前 S6 为 build-cb309902e59c/artifacts/preview.html，SHA-256 为 `6efa08e9bb03e4ae2f906d2da39b7dbf026c2d0db5e999393546783255550bdf`。
- 旧版为 docs/acceptance/01A/01A.html，SHA-256 为 `3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec`。
- LDS v0.1.0 ZIP 摘要与 vendor-lock.json 一致，均指向 `3e724e782c93faa0575ed8d1bdb22e01ad6c8f836cc9193019b22f1c4977923a`。

从 [inspect.cjs](noscript/inspect.cjs) 所在目录加载环境 `source /workspace/work/plus/env.sh`，执行 `TMPDIR="$PWD/tmp" node inspect.cjs`。复跑可另建工作目录保留两个单文件子目录结构、tmp 和脚本，避免覆盖记录。实跑退出 0 仅表示测量执行完成。每组新建 offline:true、javaScriptEnabled:false 上下文，仅 file:// 请求单件，navigator.onLine 为 false，(scripting: none) 为真，noscript 文字存在。使用浏览器键盘逐键操作，自动化读取 DOM、样式、命中元素并截屏，未改页面、注入控件、直接设焦点或脚本滚动。

## 观察与判据

Tab 到跳到正文，再 Tab 到页首本课讲义，Enter 原生展开 details。焦点此时为 BODY，H2 在 y≈80。再 Shift+Tab，activeElement 为 [data-handout] > summary，匹配 :focus-visible。下表为此时矩形，单位为 CSS px，两个版本读数相同。各行均实际查看新旧原图。

| 视口 | summary 顶至底 | 当前 S6 | 旧版 |
| --- | --- | --- | --- |
| 320×800 | −0.344 至 43.656 | [图](noscript/S6-320x800-off-reverse.png) · [逐步数据](noscript/S6-320x800-off.json) | [图](noscript/old-320x800-off-reverse.png) · [逐步数据](noscript/old-320x800-off.json) |
| 390×844 | 0.125 至 44.125 | [图](noscript/S6-390x844-off-reverse.png) · [逐步数据](noscript/S6-390x844-off.json) | [图](noscript/old-390x844-off-reverse.png) · [逐步数据](noscript/old-390x844-off.json) |
| 1440×900 | −0.313 至 43.688 | [图](noscript/S6-1440x900-off-reverse.png) · [逐步数据](noscript/S6-1440x900-off.json) | [图](noscript/old-1440x900-off-reverse.png) · [逐步数据](noscript/old-1440x900-off.json) |

顶栏覆盖 y=0 至 65。焦点描边 2px、偏移 3px，最下沿最高也只有 y=49.125。每组 3×3 命中采样全部落在顶栏或其子元素。图中能看见顶栏链接和下方讲义标题，看不到折叠三角、summary 或焦点环。Space 在六组都使 open 从 true 变成 false。该键正常激活原生开关，风险来自用户无法判断当前焦点，可能误当翻页。[320 收起后](noscript/S6-320x800-off-space.png) 直接出现源码与证据，开关仍不可见。[1440 收起后](noscript/S6-1440x900-off-space.png) 布局回移，开关才露出。

两版均加做对照。[320×640 无 JS](noscript/S6-320x640-off-reverse.png) 顶栏按断点取消粘性，能看到开关及侧边、底部焦点线，上缘仍有裁切。[320×800 启用 JS](noscript/S6-320x800-js-entered.png) Enter 后开关直接居中并聚焦，反向遍历转向参考答案。不能用这两种情况代替三组目标视口。

## 依据及分流

1. design.md 第 3–5、348、462、481、484–486 行和 lesson-spec.md 第 226 行。Markdown 走 LDS，原生讲义定位、反向键盘操作及焦点不被遮挡直接适用。D04、D08 失败，影响 D07 讲义操作路径及 T12。无 JS 内容可读这一事实可以保留，单凭 D09 的静态可读性不能证明键盘达标。
2. 锁定 ZIP 的 DESIGN.md 第 58、67、75、99 行要求粘性顶栏为焦点留出偏移，原生折叠的 Enter、Space 和焦点行为独立于运行时。docs/production/domain.md 第 120、127 行要求补齐脚本外的适用项。docs/production/README.md 第 36、39、43、48、65 行要求必需检查全部通过。独立讲义入口的原生操作完全丢失可见焦点，属重要交互失败，不能按局部排版残留放行。此结论不依赖把全部测试条件做笛卡尔积。
3. ZIP 的 styles/layout.css 第 1–20、57、88–90 行提供白色粘性顶栏及带 id 目标的偏移。templates/lesson/components/markdown.mjs 第 189–190 行将锚点设在 details 内的 H2，外面的 summary 无 id。build-markdown.mjs 第 62、72–84 行生成页首链接，只给目录控件追加偏移。实测 H2 的 scroll-margin-block-start 为 80px，summary 为 0px。templates/lesson/scripts/markdown-fragments.js 第 17–21、47–58 行靠脚本居中、纠正遮挡，禁用脚本后没有等效保护。对应当前 HTML 第 155–174、211、536–548、693、1117–1121、1147–1158 行。没有指向教材内容或绑定错误的证据。
4. 建议在获准的 MBI Markdown 呈现模板为原生焦点和讲义锚点预留顶栏、开关及完整描边空间，覆盖脚本关闭时的正常和短视口。回归时验证首次定位、正反遍历、Space/Enter、重复定位、深链和其他折叠开关。保留固定 LDS 与正文，不手改 HTML。本次未试修。按 README 第 55 行及 records.md 第 56 行，只读查因不扣预算。若具写权与页面预算，派全新 page-fix，随后新构建者重做 S6、两位新审查者完整复验 S7。无权或预算耗尽仍未关闭时阻断，保留有效上游状态，不记 Verified。

[环境](noscript/env.json) · [原始日志](noscript/run.log) · [退出码](noscript/run.exit) · [证据摘要](noscript/evidence.sha256)

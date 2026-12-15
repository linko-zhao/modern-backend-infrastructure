# 01A I17 独立工程复核

**结论为通过本次禁用脚本的修复。** I17 原问题会导致盲操作，按 P1 对待，建议以最终版本关闭。另有启用脚本时的页尾轮廓裁切 V01，判 P2，保留待修。以下结论仅用于工程复核，未代签 S6、S7 或交付。

## 对象与边界

- 基线 `7ca68cd125992300cc5c309f8ec25fc90acd0683c73af0392000901be3344daf` 至 `57d12da987b74abea461d63329406f0920396336e8d0ec1f9d4530f39302ecfe` 只变更 `templates/lesson/components/build-markdown.mjs`。最终审查的工作树差异与该提交差异逐字节相同，`git diff --check` 退出 0。见 code-review 下 `identity.log`、`final.diff`。构建组件 SHA-256 为 `4419942e7cdd7148a3730ee13f8ea716625bf468444bcbaf92488ca20b29c6b1`。
- 旧页取 build-cb309902e59c，SHA-256 为 `6efa08e9bb03e4ae2f906d2da39b7dbf026c2d0db5e999393546783255550bdf`。独立重建的中间页为 `d662c1fa6904c0c4487694a6236c1a881558f713185694ed90ef96d03ae00e58`，最终页为 `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2`。对应单文件副本依次为 `baseline/preview.html`、`after/preview.html`、`final/preview.html`。中间页用于证明单靠 scroll-margin 不能预留页尾空间。
- 单独审查仓外原件 `/workspace/work/plus/static-check/test_noscript_focus.mjs`，SHA-256 为 `2d00a8fb827181a06857c1b23170469a0e2758fd90c78dcf49f26af286d15e9d`。此测试不在上述两个提交的差异内。未改仓库、调用生产控制器、读作者报告、提交或推送。

## 核验与证据

从仓根加载 `/workspace/work/staticplus/env.sh`，EV 为 `/workspace/work/staticplus/code-review`。Linux x86_64，Node v24.22.3，Python 3.12.14，Playwright 1.56.1，完整 Chrome for Testing 151.0.7922.34，默认缩放，浏览器上下文 offline，file://。先对旧页运行独立探针，再审查修改与专项测试。所有操作由浏览器键盘事件触发，探针只读，未以编程聚焦或滚动代替键盘。

1. `TMPDIR="$EV" node scripts/build-lesson.mjs --source content/01A/content.md --output "$EV/final/preview.html"` 退出 0，含静态校验。中间页同命令输出到 `$EV/candidate.html`。见 `final-build.log`、`build.log`。另执行 `node scripts/verify-design-tokens.cjs` 退出 0，见 `tokens.log`。逐字节剔除新增 565 字节 CSS 后最终页等于旧页，未变更正文、脚本、DOM、LDS 锁和资源。
2. 在 EV 执行 `node probe.cjs "$HTML" "$LABEL"`，标签 old、candidate、final 对应原旧页、中间页、最终页，退出均为 0。见各标签的 .log、.json 及同名前缀截图。依次验证 Tab 两次 → Enter → Shift+Tab → Space → Enter，然后同页切换源码与验收片段，逐项展开、向前访问、倒退返回、恢复。11 组 CSS 像素视口为 320×640、390×844、1440×900、320×260、640×320、1440×280、390×667、320×568、768×480、1199×560、1200×560。每组启用及禁用脚本各一次，偏好减少动效，未观察到非文件请求、脚本异常或页面横向溢出。最终页禁用脚本共 275 次 summary 观测，含答案、讲义和 API、DDL、RUN 三项源码，实线 2px、偏移 3px、四边在可见范围、中心命中。启用脚本时逐步记录去除截图路径后与旧页相同。探针退出 0 代表运行完成，判据结果另见 `python3 -B verify.py` 与 `verify.log`，退出 0。
3. `node fragments.cjs` 每次新开页，避免沿用讲义展开状态。旧、终两版各以 #本课讲义、#参考答案 和 #源码与证据 进入，前两条 Shift+Tab，第三条先 Tab 至来源索引再 Shift+Tab，随后 Space、Enter。320/390/1440×900 及 320×260、390×640、390×641 共 36 例，见 `fragments.log`，退出 0。最终版均可见并可往返切换。320×260 的讲义和答案标题纵坐标 171.66–205.25，顶栏已转静态，标题未被挤出可见区。640/641 两侧均能看到焦点。
4. `node /workspace/work/plus/static-check/test_noscript_focus.mjs --html "$EV/$DIR/preview.html"` 在 baseline、after、final 下依次运行。见 `baseline-test.log`、`after-test.log`、`final-test.log`。旧页 8/8 失败、退出 1，其余均 8/8 通过、退出 0，输入摘要不变。320×900 旧页倒退后讲义 summary 顶部 −0.34，中心命中顶栏 SPAN，按键仍能改变开合。终版顶部 79.66，外框上边 74.66，高于顶栏底部坐标 65 约 9.66px，中心命中 SUMMARY。另目视对照 `old-390x844_off-handout.png` 与 `final-390x844_off-handout.png`、`final-320x260_off-answer.png`。
5. `node bottom.cjs` 在旧页与中间页发现页尾裁切，见 `bottom.log`。最终以 `node last.cjs` 复验旧、终两版，320×900、390×844、1440×900、320×260、390×640、390×641，启用与禁用脚本共 24 例。均退出 0。见 `last.log`、`final-last-390x844-false-4.png`、`final-last-390x844-true-4.png` 与同组 6 号截图。在 #源码与证据 后 Tab 四次到 RUN，Enter 展开，Tab 落在来源链接，Shift+Tab 回到 RUN，Space 收起。390×844 禁用脚本时页尾净余量由 −4.36 变为 +3.64px。三条外边及底边均可见。

## 工程判断与遗留

- 新样式只在 `@media (scripting: none)` 生效。正文键盘目标增加块方向滚动边距，折叠内首个 h2 的片段定位另计 summary 与间隔，页末 8px 内边距为外框提供实际空间。与原 LDS 的 64px 顶栏变量、真实 65px 边界及 5px 外框在本课所测范围匹配。未覆盖不支持 scripting 媒体查询的引擎、任意长的跨行讲义摘要、用户自定义字号或原生 200% 缩放。未做完整 smoke、其他课、实机或业务验收。
- **V01，P2，启用脚本时仍存在。** 390×844 的 RUN 底部 842.52，外框超出视口约 3.52px，320×900 和 1440×900 约 4.2px，旧页相同。左右与顶部轮廓、文本、开合三角仍可见，中心命中，下一项来源链接和逆向切换正常。下缘不完整影响局部辨认，不构成盲操作。启用脚本的改动不在本席授权，建议后续获权后给脚本模式页尾同样留白并复测历史定位，未将该项计作关闭。
- **P3，测试补强建议。** 专项脚本核对单文件摘要、实际禁用脚本与断网、片段、Tab 落点、命中、轮廓四边、切换前后状态与恢复，能拒绝旧页。只测 900 高与讲义主路径，对中间版本页尾问题无断言，且跳转时仅检查目标可见，没有明确要求 `open` 为真。宜增加 RUN 页尾、答案、640/641 高度以及讲义到达时展开断言。独立复核已覆盖这些行为，未更改测试原件。

证据均在同级 `code-review/`。相对路径清单见 `checksums.txt`，不含清单自身。

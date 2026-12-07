# Issue #14 — 一级教学目录验收

基线：main 0bc679cab4fa630d8d94d891643541d956ea12446b33e5ec96349d6a75f5347e。仅修改公共导航契约、样板源及确定性生成物、设计/测试；不改课程事实、模型、正式发布进度或自动化。

- 02A：14 → 8 项。Redis、Valkey 归入「网络与命令执行」；学习路径归入导读；两条真实证据归入工程证据与取舍。讲义独立快捷入口，非目录项。
- 显式 tocLabel / tocParent（二选一；父章必须为紧邻一级组），保留原 section/H3 ID 及正文长标题。非法契约、重复 ID、目录顺序与失效引用由构建/静态验证拒绝。
- Windows Chromium 158.0.8127.91，离线 file://；桌面 38px、窄屏 44px；14/22/4/12/6px 对应字号/行高/间隔/横向内边距/圆角。
- 实测：1600/1440/1200/1199/768/767/390/320px；全部一级锚点、5 个旧子节 hash、历史前进后退、正反滚动/页尾、移动展开关闭、长标签换行、键盘与 Esc、无 JS、200% 字体、短视口及 reduced motion。
- 最初长标签测试在 1199px 仍能单行容纳；延长测试字符串后各宽度真实换行且无横向溢出。首次 02A 重建在 Windows 默认 GBK 失败；生成器明确 UTF-8 与 LF 并同步目录元数据后回归通过。

## 执行命令及结果

- node scripts/build-lesson.mjs --source samples/v2/template-demo/lesson.json --output samples/v2/template-demo/index.html （PASS）
- node scripts/build-lesson.mjs --source samples/v2/week-02/02a-source/lesson.json --output samples/v2/week-02/02a.html （PASS）
- node scripts/test-template.mjs （PASS，A/B/C 变体、非法契约、静态与确定性构建）
- node scripts/test-02a.mjs （PASS，144 组合、2216 快照、9 场景、77 源码链接、确定性 prepare/build）
- node docs/v2/audit/verify-design-tokens.cjs （PASS，25 固定色 / 159 必要对比度组合）
- node scripts/smoke-navigation.mjs （PASS，见 navigation-check.json）
- node scripts/smoke-reading-layout.mjs （PASS，桌面正文 672px、目录宽 240px、间距 32px；窄屏/200% 字体无页面横溢）

- node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo （PASS）
- node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a （PASS，9 引导场景及实验交互）
- python3 -B docs/v2/02a/evidence/test-evidence.py （PASS，5 项；Windows checkout 自动转换 CRLF 曾令归档 hash 不匹配，按 HEAD 原字节还原本地归档后通过；未修改归档）
- python3 scripts/test-release-index.py （PASS，4/96 正式课、独立预览入口）
实际截图：[桌面子节深链接](desktop-deep-link.png) · [移动端目录展开](mobile-directory-open.png)。原始导航几何与断言：[navigation-check.json](navigation-check.json)。

边界：本轮本机 Chromium 验证，不宣称 Safari/Firefox、读屏或完整 WCAG 认证；CI/Pages 发布状态待远端运行。

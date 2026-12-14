# Issue #15 — Header / Lesson Hero 职责分离验收

基线：main 6632cb26123754d9edd4b22a430e891ad43c54babc153d097d5c4a7f1662584c（#14）。

## 实现

- Header 只保留目录返回、课号、讲义、有效相邻课链接；宽屏目录展开时使用左目录原生 summary 收起，收起后 Header 恢复入口出现；中窄屏始终有同一入口。移除理解验收、当前章节重复信息和预览徽章。
- Hero 保留完整 H1 与原有引入；阶段、组件来自现有 course-catalog；02A 预计时长及 K02 知识域来自原导读，显式同步到 02A 源 metadata 与 prepare.py；demo 缺失教学元信息不补造。预览弱提示仅在 Hero，正式课不显示。
- 相邻课按 A/B/C 真实顺序，按 preview/formal 域分别检查规范路径、实际文件、V2 builder、课号和发布域；正式课还需存在 published-lessons 登记。当前 02A/模板 demo 均无符合条件的相邻课，不生成占位或误链 V1；新相邻课发布后需重建对应课件更新导航。
- Header 53px（实测 1600/1440/1200/1199/768/767/390/320），白底、1px 底边、无阴影、44px 点击高度；短视口剩余不足 240px 或 Header 占高度超过 40% 自动解除 sticky；实测 320px/200% 字体、720px 高度下 Header 305px，解除 sticky、无横溢。
- 保留 #14 一级目录、全部旧锚点、模型、25 固定色、正式课程及正式发布 manifest/catalog、自动化。

## 实际测试

环境：Windows Chromium 158.0.8127.91，Node 24.22.3，Python 3.13.9，file:// offline。以下通过：

- node scripts/build-lesson.mjs --source samples/v2/template-demo/lesson.json --output samples/v2/template-demo/index.html
- node scripts/build-lesson.mjs --source samples/v2/week-02/02a-source/lesson.json --output samples/v2/week-02/02a.html
- node scripts/test-template.mjs — 确定性构建、A/B/C、有效相邻路径、缺失目标、V1 与跨发布域拒绝等测试。
- node scripts/test-02a.mjs — 144 组合、2216 快照、9 场景、77 源码链接、确定性 prepare/build。
- node docs/v2/audit/verify-design-tokens.cjs — 25 色及 159 必要对比度组合。
- node scripts/smoke-navigation.mjs — 8 宽度实测 53px Header、触控高度、无遮挡，旧 hash、历史、讲义、滚动、键盘、200%/短视口及 reduced-motion。
- node scripts/smoke-reading-layout.mjs — 原正文居中、目录留白、局部表格滚动及 200% 放大。
- node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo
- node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a
- node scripts/smoke-v2-release.mjs — 4/96 正式课、独立预览、同源下载字节一致、计算对比度及真实浏览器断点。
- python3 -B docs/v2/02a/evidence/test-evidence.py；python3 scripts/test-release-index.py。

首轮 200% 字号时顶栏 305px 仍粘性，优化为超过视口 40% 解除 sticky 后重测通过；构建占位空行已消除尾随空白，git diff --check 通过。

实测截图：[桌面 Header/Hero](desktop-header-hero.png) · [320px 移动](header-hero-320.png)；[导航断言](navigation-check.json) · [版式断言](reading-layout-check.json)。

边界：本地 Chromium 验证，不宣称完整 WCAG 或其他浏览器/辅助技术已验证。远端 CI 和 Pages 最终部署状态待运行。

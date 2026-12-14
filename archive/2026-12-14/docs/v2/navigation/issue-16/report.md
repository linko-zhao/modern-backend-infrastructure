# Issue #16 — 视口中心轴与宽屏阅读二次校准

基线：main c57017370b83cdeafef4a406ae90a34f958081d38530d2120ef0431e05097444（#15）。用户实施中明确确认正文自身始终在网页中心，而非目录与正文组合居中；这一要求覆盖原 issue 中「剩余主区居中」表述。

## 实现与取舍

主区以视口水平中心为基准，目录独立左置。展开目录时按两侧各 232px 目录 + 40px 安全间隔 + 32px 外边距计算对称安全空间；右侧只有留白，不增加右栏。目录折叠仅释放宽度，不移动正文中心。常规外框/顶栏 1600px，展开目录的定位外框上限 1728px，允许大屏中央宽内容达到 1120px。普通正文 768px、讲义 640px；普通图在阅读栏，五列及以上直接宽表与 D3/D4 复杂 figure 显式沿同一中心轴扩展。工作台内部操作布局、图与控制关系不改；正文 16px / 1.8，16px 段间、48px 主章节间距、32px 小标题上方间距。

| 视口 px | 实测正文宽 px | 实测宽内容 px | 展开中心 px | 收起中心 px |
|---:|---:|---:|---:|---:|
|1200|592|592|600|600|
|1280|672|672|640|640|
|1440|768|832|720|720|
|1600|768|992|800|800|
|1920|768|1120|960|960|
|2560|768|1120|1280|1280|

各项目录至主区安全间隔实际 40px；正文窄一些的桌面宽度让出空间，避免遮挡，不偏移。实测 1920px 比较：原 672px、选定 768px、候选 880px 的全宽中文容量约 42/48/55，代表英文字符宽度估计 85/97/111；导读首两行实际字符数 42/44、48/50、56/56。选 768px 而非机械应用 880px，避免行长负担；1440px 的 880px 候选实际受安全边界限制为 832px。估计并非所有内容固定行长。

## 实际验证

Windows Chromium 158.0.8127.91，Node 24.22.3、Python 3.13.9，离线 file://。实际命令均通过：

- node scripts/build-lesson.mjs --source samples/v2/template-demo/lesson.json --output samples/v2/template-demo/index.html
- node scripts/build-lesson.mjs --source samples/v2/week-02/02a-source/lesson.json --output samples/v2/week-02/02a.html
- MBI_BASELINE_HTML 指定 #15 生成的 02A，MBI_SCREENSHOT_DIR 指定截图目录，node scripts/compare-reading-layout.mjs — 五种宽度真实截图及 880px 候选对比。
- node scripts/smoke-reading-layout.mjs — 1200/1280/1440/1600/1920/2560 宽屏中心及目录收起/恢复、普通/复杂图、讲义和宽表、1199/768/767/390/320、200% 字体、键盘局部表/代码滚动、无 JS。
- node scripts/smoke-navigation.mjs — 8 宽度、锚点、目录、历史、200%、短视口和 reduced-motion。
- node scripts/test-template.mjs；node scripts/test-02a.mjs（144 组合、2216 快照、77 源链接）；node docs/v2/audit/verify-design-tokens.cjs（25 色、159 对比度）；python3 -B docs/v2/02a/evidence/test-evidence.py；python3 scripts/test-release-index.py。
- node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo；node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a。
- node scripts/smoke-v2-release.mjs — 4/96 正式课、同源下载字节一致、计算对比度。

## 实际截图及原始数据

以下对比图由各宽度真实浏览器截图等比缩放并左右拼接，左为 #15 基线，右为 #16 最终版：
[1280](comparison-1280.jpg) · [1440](comparison-1440.jpg) · [1600](comparison-1600.jpg) · [1920](comparison-1920.jpg) · [2560](comparison-2560.jpg)。
[1440 最终原尺寸](final-1440.jpg) · [880px 候选 1920](candidate-880-1920.jpg)。
[宽图](desktop-wide-figure.jpg) · [宽表](desktop-wide-table.jpg) · [工作台](desktop-workbench.jpg) · [收起目录](desktop-collapsed.jpg) · [200%](font-200-evidence.jpg) · [移动端](mobile-evidence-table.jpg)。
[行长及版本比较 JSON](layout-comparison.json) · [几何及响应式断言](reading-layout-check.json) · [导航](navigation-check.json) · [发布](release-check.json)。

本次未改教学事实、模型、正式课程、正式 manifest/catalog、自动化、原 25 色。未验证其他浏览器、完整辅助技术/WCAG、远端 CI/Pages 最终部署。

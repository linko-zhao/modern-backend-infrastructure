# V2.1-01 阅读导航验收（Issue #10）

日期：2026-12-07（北京时间）。仅改造公共阅读导航、必要的构建期 H3 标记、相关测试及可重复构建的 demo/02A V2 预览；不提前处理 #11 版式、#12 工作台及 #13 综合交付。自动日更未恢复。

## 交付与行为

- 宽屏左侧目录粘性定位，结合顶栏的实际高度和文档底部留白计算可用高度；长目录局部纵向滚动。顶部常驻轻量导航显示当前章节、目录开关、返回正式目录、讲义与验收入口；目录收起可恢复。中窄屏使用相同的目录链接从阅读中部收纳/展开，点选后关闭并聚焦正文，不复制导航。短视窗或字号过大时保留自然流、取消粘性。
- Scrollspy 用当前实测顶栏高度和根字号留白作为读取线；正文锚点与局部焦点控件共享对应 scroll-margin。唯一 aria-current、父组标记与顶部标题同步；不改普通滚动历史、不抢焦点或自动移动正文。点击链接加入原生同文件历史，前进后退和初始深链接正确；独立讲义明确展开，保留模型状态。
- 10 个原 H2 ID、讲义入口原样保留；02A 以既有标题新增 3 个明确 H3 ID，构建器只收录显式 data-toc 标记，验证拒绝隐藏/重复 H3。静态原生链接可离线无 JS 阅读。
- 公共规范同步更新 design.md §4.3、§5.2（H3 标记、页末高度、正文偏移）及模板 README；未更改既定 25 色、其他教学要求或阅读/工作台范围。

## 实际检查

被测提交 [eb97b15](https://github.com/linko-zhao/modern-backend-infrastructure/commit/eb97b15c32fc4f7c63020753cc431f2c9440bc9f122661b91ef2c3796d2bf131)，[CI 47732007909](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47732007909) **success**。runner Ubuntu 24.04 / Node 22 / Python 3.12 / Playwright-core 1.56.1 / 实际 Chromium 141.0.7390.37；2026-12-07 09:55（北京时间）。本地 Chromium launcher 缺可执行文件，未声称本机浏览器通过。

| Issue #10 验收项 | 实际结果 |
|---|---|
| 宽屏长页、窄屏中部目录、缩放与短视口 | 1600/1440/1200/1199/768/767/390/320px 全通过；正常高度左栏/顶栏粘性或中窄屏原位收纳，当前项在目录可视范围；320px 根字号 32px（200%）、1440×260px 短视口取消粘性，无页面横向溢出，仍能从自然流导航 |
| 全部锚点、深链接、历史、普通/反向滚动、末章 | 14 个锚点全逐一点击，焦点都在目标，桌面顶栏底 61px、目标顶部 76.5–77.47px；原生 back/forward、初次 hash、反向滚动、页末、目录开闭及尺寸切换通过；正常滚动 hash 和 history.length 不变 |
| 键盘与离线 | Tab/Shift+Tab、Enter/Space、Esc、跳到主要内容、收纳后焦点回到控制/目标、reduced motion、无 JS H3 原生导航/讲义、file:// 断网，零控制台错误、零外部请求、零失败资源 |
| 回归与实际证据 | 新增 smoke-navigation.mjs；既有 smoke-v2-release.mjs、smoke-lesson.mjs 样例及 02A 实际 Chromium 通过。25 色/159 对比组合静态、A/B/C/确定性/负向校验、隐藏/重复 H3 拒绝、144 配置/2216 快照/9 场景/77 固定链接、证据 5 项检查与正式目录 4/96 均通过。真实 DOM 检查最低正常文字 4.814:1、必要非文字 3.940:1（仅所测范围）。同源 HTTP 下载 192172 bytes 与样板一致。 |

本次新增 N01–N03 的导航验收通过，N04–N06 完整 V2.1 交付待后续任务，不能把 #10 的局部验收称为全部 V2.1 已完成。原 #9 记录不覆盖。

## 截图与测试原始记录

- [真实桌面滚动中部（1440px）](desktop-reading-middle.png)
- [真实 390px 目录展开](mobile-directory-open.png)
- [真实 390px 选锚点后定位](mobile-anchor.png)
- [原始导航 JSON](navigation-check.json) 直接从 CI artifact 原样归档；[全部截图与浏览器记录 artifact](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47732007909/artifacts/16021753799)，原 ZIP SHA256 `092409dc226b52c2b50540c4f32d116cd4ad2235f68c5f9e5dc4248a7ce138e8` 已验证；CI artifact 有保留期限。
- [在线样板](https://linko-zhao.github.io/modern-backend-infrastructure/samples/v2/week-02/02a.html) HTTP 200 且字节和被测提交的样板一致。基于 V2.1 起点 `8d403e7` 对正式 lessons/、labs/、curriculum-roadmap.md、knowledge-map.md、index.html 执行 git diff --exit-code 无差异，旧正式进度仍 4/96。

## 失败修正记录

1. [47731566176](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47731566176)：实际浏览器发现页末目录顶部进入顶栏（29.09px < 顶栏底 61px）；[0d5f03e](https://github.com/linko-zhao/modern-backend-infrastructure/commit/0d5f03e55b8b7eadc765b71ebfd5bcd0ef75d720fb2965d58d6ed47aafaa66da) 扣除底部留白，页末回归通过。
2. [47731757064](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47731757064)：1199px 打开收纳目录时正文移动；通过日志及失败截图定位滚动偏移与粘性控件聚焦行为，最终提交将 scroll-margin 限于正文目标、指针聚焦使用 preventScroll；全视口重测通过。
3. [47732007909](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47732007909)：新导航专项和原浏览器/模型/发布回归全部真实通过。

## 局限与下一阶段

仅实际 Chromium；其他浏览器及完整辅助技术/WCAG 认证未验证。320px + 200% 根字号时顶栏退回自然流，以保证阅读/操作空间；正常 390px 黏性顶栏约 157px，较宽屏 61px 更高。在移动端截图中，宽证据表仍有列太窄、逐字换行；正文与目录间的宽屏大片留白仍存在，交给 #11 统一版式/宽表局部滚动。本轮不改变这两处版式或实验控制区位置。现有模拟与历史实测证据边界和完整 W02 待复现状态不变。

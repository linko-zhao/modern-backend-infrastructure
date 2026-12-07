# V2.1-02 阅读版式验收（Issue #11，用户反馈修订版）

2026-12-07（北京时间）。本轮只优化公共阅读版式、目录密度及样板；不改变 #10 导航交互契约、#12 实验控制顺序、教学事实、模型、证据、正式课、实验工程或自动日更。

## 实施与用户反馈

- 初版 [8062b73](https://github.com/linko-zhao/modern-backend-infrastructure/commit/8062b73d55ab3f964da34100274355e862a342c9c8def0f6babc09e587fc99ac) 统一左轴并改进窄屏表格、已有标题语义；[CI](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47733768771) 通过；[4741975](https://github.com/linko-zhao/modern-backend-infrastructure/commit/474197500e021e75db07d0cb259caba3320e897cfbdc4b76d72663b9e47fc7f4) 加入截图左右端点断言，[CI](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47734065525) 通过。
- 用户复核指出宽屏正文未居中、与目录过近，目录太紧凑且不需要下划线。因此最终 [9bb1721](https://github.com/linko-zhao/modern-backend-infrastructure/commit/9bb172175d1a714f7ef8b1218ee43ba030bb468f2ae06647c50a77fcbaaa6ac3) 取代强制左轴：主栏在目录之外的剩余网格内居中，42rem 正文、40rem 讲义、66rem 工作台与必要宽表共享水平中心轴。目录 13rem→15rem，网格间隔 24→32px，条目间隔 4→8px、上下内边距各 12px、行高 1.65。目录默认/悬停/当前项无下划线；当前项灰底、左边线、字重、aria-current 和独立焦点轮廓保留，正文/快捷链接不受影响。同步 design.md §2/§4/§5/D03/N04、模板 README 与 #11 验收目标。
- 表保留 6rem 最小列宽，长解释表标记 data-table-kind="prose" 使用 10rem；宽表在桌面目录打开时沿中心轴向两侧扩展但不越过主区。窄屏使用命名、可聚焦的原生横向滚动区，提示可见；代码局部横向滚动。保留原数据、单位、语义、说明及折叠。重要的原段首约束、正常/异常、推导、反证、取舍标签及五张机制图标题提升为 H3，文本/顺序不改。
- #11 初版逐个比较 16 个修改的源片段（HTMLParser 收集文本、空白归一化），与 #10 基线完全一致。最终反馈改动仅模板 CSS/design/README、浏览器断言与生成 HTML，不修改任何源片段或模型。

## 最终实际验收

被测提交 `9bb1721`，[CI 47740431124](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47740431124) **success**。Ubuntu 24.04 / Node 22 / Python 3.12 / Playwright-core 1.56.1 / 实际 Chromium 141.0.7390.37；北京时间 11:10–11:11。本地仅执行静态/模型构建测试，实际浏览器由 CI 执行。

| 验收项目 | 实际结果 |
|---|---|
| 宽屏居中与间隔 | 1440px：目录 240px、网格间距 32px、主栏 x=328 宽1056、正文 x=520 宽672，目录边缘至正文左边缘 248px；1200px：主栏 x=304 宽864、正文 x=400 宽672，目录至正文 128px。正文、宽表、工作台中心轴一致（断言误差 ≤1.1px），展开与收起/恢复居中、讲义 638px 内宽与 17px 内缩、无重叠 |
| 目录阅读 | 14/14 个真实链接 text-decoration-line=none，当前项/hover 亦无下划线；间隔 8px、纵向内边距 12px、14px 字体行高 23.1px，最小控制高度 44px；当前项边线 rgb(56,56,56)、灰底 rgb(238,238,238)，#10 的当前锚点、键盘、滚动、深链/历史、短视口和移动收纳行为回归通过 |
| 响应式宽表/代码 | 1200/1199、768/767、390/320px 页面无整体横溢，宽表局部滚动且键盘焦点 2px；390/320px 九列真实证据表各列至少 96px、总宽 864px、容器内宽分别 356/286px，样本数值 0.107 保持一行，长解释表至少 160px。左右端点可达，320px/200%根字号32px 时最小列宽192px、九列1728px，代码宽1342px 在188px容器内滚动，正文无横向位移、无 JS 可读 |
| 语义/原能力回归 | 保留 14 个锚点、讲义和原有折叠；25 固定色、159 允许对比组合与公共校验、A/B/C 构建、144 配置/2216 快照/9 场景/77 固定链接、证据5项、原真实导航/离线/模式/导出/播放等通过。未声称全 WCAG 或其他浏览器认证 |

## 最终真实截图与记录

[完整 artifact](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47740431124/artifacts/16025935841)（有保留期限）；ZIP 下载核对 SHA256 `e81be6df5826f80095b4eaa30835a47a4e0150e19f5f83b1114a62ffeec7aa61`；以下 PNG 和 JSON 原样归档：
- [桌面：居中正文与宽松无下划线目录](desktop-mechanism.png)
- [桌面：居中宽证据表](desktop-wide-table.png)
- [桌面：居中工作台](desktop-workbench.png)
- [移动端：宽表左端](mobile-evidence-table.png) / [右端](mobile-evidence-table-right.png)
- [实际布局 JSON](reading-layout-check.json)

与 #10 完成提交 `84b8e8b` 比较，原正式 lessons/、labs/、课程路线、知识地图、index.html、02A 模型与证据无差异。在线 [02A V2 预览](https://linko-zhao.github.io/modern-backend-infrastructure/samples/v2/week-02/02a.html) 与被测 HTML 字节一致（194129 bytes）；正式进度 4/96，未新发正式课、不恢复自动日更。完整 V2.1 仍待 #12/13，跨浏览器/完整辅助技术及真实 W02 链路未验证。

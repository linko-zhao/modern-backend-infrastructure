# 01A · 超时以后，订单到底成功了吗？

**Verified · S8 已完成。** [下载独立课件](01A.html) 后，直接用浏览器打开 HTML 即可断网学习。启用 JavaScript 可操作订单回放。此文件仅供独立预览，正式进度仍为 0/96，未启用调度。

[交付审查](reports/delivery-2cbcf7b895c6.json) · [运行记录](run.json) · [双仓对照](dual.md) · [文件校验](SHA256SUMS) · [主控手册](../../production/controller.md)

## 页尾键盘焦点

在“源码与证据”连续按四次 Tab 进入最后一个 RUN 开关。旧版已经滚到页尾，开关本身可操作，但底部焦点线超出视口约 4 像素。功能席 I18 与视觉席 V18 指向同一问题，对应旧账本 I2、I3。新运行保留两条原始发现，并将修订合并为一次。原两席及裁定按 P2 记账，独立工程复核将旧页风险评为 P1。两者均要求实测关闭并通过 D04。

启用脚本时，模板在正文末尾为 2 像素外框及 3 像素偏移留出 6 像素。禁用脚本时仍保留原有的 8 像素。上轮[隔离试修](blocked-runfocus/reports/isolated-trial.json)发现，两种模式一律使用 8 像素会影响桌面端滚动后重新聚焦时的目录跟踪，因此本轮分别验证焦点与目录。

[模板样式](../../../templates/lesson/components/build-markdown.mjs) · [RUN 焦点回归](../../../tests/test_run_focus.mjs) · [历史导航回归](../../../tests/test_mbi_history.mjs) · [无脚本回归](../../../tests/test_noscript_focus.mjs) · [工程复核](reports/engineering-review.md)

专项测试在旧页开启脚本时 6 组均失败，禁用脚本时 6 组通过。新页 12 组全部通过。下表为 RUN 闭合时，焦点框下沿到视口底部的距离。负值表示被裁切。

| 视口宽度 × 高度 | 旧页，CSS 像素 | 本页，CSS 像素 |
|---|---:|---:|
| 320 × 900 | −4.203 | +1.797 |
| 390 × 900 | −3.516 | +2.484 |
| 1440 × 900 | −4.172 | +1.828 |

桌面端上滚 8 像素后反向再正向 Tab，原位聚焦时目录仍指向“源码与证据”。展开 RUN 会使页面变长，目录可能暂时跟随视口切回上一章，Tab 进入代码后回到末章。另有一项既有边界，在 320 × 300 的极矮屏禁用脚本时，系统图滚动区域首次聚焦后需要向下滚动才能看到完整下边线。图可横滚，焦点可继续移动。见[工程复核](reports/engineering-review.md)。

## 独立验收

两席在同一份真实单文件的不同副本上使用断网 Chromium 测试。范围包括 320、390、1440 像素、断点、原生 200% 缩放、键盘、无脚本、减少动效、图表、独立讲义、答案和源码折叠、五组订单回放。L1 是教学推演，未取得 L2，未执行 L3。

[preflight · 6 项](reports/preflight.json) · [page-fix · 1 项](reports/page-fix-b194e8b73f3e.json) · [build · 6 项](reports/build-e75496709a1c.json) · [functional · 33 项](reports/functional-29fac88e1c7e.json) · [visual · 21 项](reports/visual-1f807f1812e5.json) · [delivery · 34 项](reports/delivery-2cbcf7b895c6.json)

| 审查角色 | 问题 | 级别与判断 | 依据 |
|---|---|---|---|
| functional | I18 | P2 · fixed | 由页首逐 Tab 和片段两路径复验。直达三宽有脚本 RUN 初达、Enter 展开和 Space 收起底边分别余 1.797、2.484、1.828px，禁脚本余 3.938、3.641、3.609px。四边均完整。反向自长代码经链接返回，讲义与历史 17+7 无回归。 |
| functional | V18 | P2 · fixed | 实看三宽 2px 轮廓、3px 偏移，按 Tab 四次到 RUN，开合与返回完整。上滚 8px 时主动移出，Shift+Tab 再 Tab 后三宽底边余 0.797、0.484、0.828px，宽屏目录随正文从理解验收回到源码与证据。原生 200% 开关脚本再聚焦余 0.555、2.727px。 |
| visual | I18 | P2 · fixed | 三宽从页首和直达各走开关脚本两种，共12组全部通过。JS底部留白6px，禁脚本8px。1440上滚8px后当前项暂回理解验收，Shift+Tab到DDL再Tab至RUN时当前项回源码与证据，底余0.828px。17+7历史及8组无脚本讲义均通过。 |
| visual | V18 | P2 · fixed | 直达四Tab，三宽JS底余1.797/2.484/1.828px，禁脚本3.938/3.641/3.609px。到达、展开、返回、关闭、再次前进四边均非负。上滚8px再聚焦后JS底余0.797/0.484/0.828px，390原图底色线仍完整占898、899两行。原生200%亦见完整四像素线。 |

构建席完成 C01–C06。36 项隔离回归全部通过。生产入口两次生成的预览与独立工程复核生成的 HTML 字节相同。工程复核另跑 44 条 RUN 路径。整改席的附加缩放探针首次未确认断网，故保留失败日志，重新断网实测后计入结果。

**交付复核更正**　S6 报告摘要误写为 14 个页内链接。原始输出与 S8 复核均为 13 个，全部有效。已保留原报告及复算证据。S8 的 34 项检查全部通过，包含按较高风险复核 I18、V18。完成后重复执行 report 与 resume，运行记录摘要未变，未重复派工。

## 版本与授权

| 运行 | 页面整改次数与限额 | 当时的结果 |
|---|---|---|
| [初次运行](blocked-runfocus/blocked-20261215/blocked-20261214/run.json) | 3/3 | S7 Blocked，I15、I16 |
| [历史导航与键盘](blocked-runfocus/blocked-20261215/run.json) | 1/1 | I15、I16 已关闭，无脚本问题 I17 阻断 |
| [无脚本焦点](blocked-runfocus/run.json) | 1/1 | 已关闭 I17，启用脚本时 RUN 底边裁切，D04 未通过 |
| [mbi-01A-runfocus-20261215](run.json) | 1/1 | I18、V18 经重建与独立双审关闭，S8 完成 |

[上次验收](blocked-runfocus/README.md)与其下各层记录按原字节保留，历史仓库相对链接按[原提交](https://github.com/linko-zhao/modern-backend-infrastructure/tree/caf94b029c3983b6bc490b9cef4df1128909787c6c5e552a1135c3c62c110a44/docs/acceptance/01A)及各次记录指向的版本解析。S1 重核授权、主线与 15 项内容输入。[教学审查](blocked-runfocus/blocked-20261215/blocked-20261214/reports/teaching-4f1aa78447dc.json)和[技术审查](blocked-runfocus/blocked-20261215/blocked-20261214/reports/technical-2355743d1bd0.json)对应同一 Content Ready 候选。保留历史教学建议 T-DING-01。正文、绑定、图解、Source v1、实验、页面脚本、固定 LDS v0.1.0 和正式入口均未修改。

| 对象 | 标识 |
|---|---|
| main | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| 候选提交 | `822aae37a10acb4384746e0555433e4c024c9821e391d664de631f20adaec186` |
| 候选 ID | `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` |
| 重建提交 | `053f96b4b2daebae7ca9f9e91e4e18f69278f465742bfba051be14d46fa2c1aa` |
| 当前页面 ID | `d34ae14172ba6af8eef94b0c5626bd2bc3c70de82b3f239421bb62640192f07a` |
| 当前 HTML SHA-256 | `9680ae8a047e85a6c473fd384ab039cc154302320a481edafde29ca8f78edf24` |
| 字节数 | 148709 |
| 运行记录 SHA-256 | `dfd1d941f0b5860c64a8e4acab71747dc1ef2eccdf2cc6454ff155bfa8d79f73` |

## 证据与复核

将[原始证据包](evidence.zip)和所有截图包解压到同一目录。报告中的相对路径从 `mbi-01A-runfocus-20261215/` 起算。收件记录、脚本与命令保留于证据包。旧版复现与专项测试材料见 `regression/`，工程复核见 `code-review/`，双仓对照见 `parity/`。在本目录运行 `sha256sum -c SHA256SUMS` 可核对所有交付文件。

[截图包 1，313 张](captures-01.zip) · [截图包 2，316 张](captures-02.zip) · [截图包 3，306 张](captures-03.zip) · [截图包 4，192 张](captures-04.zip)

由同一 Codex 主控在仓外执行一次性[锁交接与授权核查](reports/automation.md)，保留旧运行、冻结新预算并调用仓内 Session 派发整改。触发追加授权的操作未实现为通用 CLI 子命令。后续收件、构建、双审汇合与交付由现有生产入口核验，派工回执按平台实际返回登记，无平台签名。仓外脚本是本次记录，禁止重复初始化。原环境可用 `python3 scripts/course.py status --root /workspace/work/supplement --run mbi-01A-runfocus-20261215` 查询。跨环境请依据封存文件、版本和摘要复核。

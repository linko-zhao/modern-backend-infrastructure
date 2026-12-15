# 01A · 超时以后，订单到底成功了吗？

**S7 Blocked · 未达到 Verified · 未进入 S8。** [诊断 HTML](01A.html) 仅用于复现。正式进度仍为 0/96，未发布，未启用调度。

[运行记录](run.json) · [无脚本独立裁定](reports/noscript-adjudication.md) · [文件校验](SHA256SUMS) · [主控手册](../../production/controller.md)

启用 JavaScript 时，I15 和 I16 的历史导航与反向 Tab 专项均已通过。禁用脚本时，讲义的原生折叠控件仍会在被顶栏遮挡时响应空格。D04、D08 和 T12 未通过。此问题需要独立于脚本的呈现修复，本轮页面授权 1/1 已使用。原始审查按各自意见保留。

## 本轮变更与实测

| 原问题 | 修复目标 | 复验路径 |
|---|---|---|
| I15 | 保留手动阅读位置，返回后不再触发其他章节的屏外控件 | 时间线滚动后跨章，后退再分别按 Tab、空格、Enter，核查下一焦点、折叠状态与下载事件 |
| I16 | 让键盘焦点和轮廓避开粘性顶栏 | 320、390 宽度下各测刷新后前进及普通反向 Tab，核对实际焦点、可见性与原生激活 |

[呈现脚本](../../../templates/lesson/scripts/markdown-fragments.js) · [历史导航回归](../../../tests/test_mbi_history.mjs) · [整改前实测](reports/original-17.log) · [工程复核](reports/engineering-review.md)

旧版原有 9 项通过，新增 8 项均失败，含无锚点入口的误下载。修订版 17 项全部通过。另有 7 项扩展测试检查了 H3 深链与焦点轮廓的部分遮挡。首次直接从带片段的地址进入，滚动、切章再后退时，本次 Chromium 在原版和修订版都会先定位到标题。这个原生定位行为保留，未发现误下载。页面核查覆盖断网单文件、320、390、1440、原生 200% 缩放、无脚本、减动、目录、折叠、图表、键盘和五组订单回放。L1 为教学推演，未取得 L2，未执行 L3。

## 独立报告

[preflight · 6 项](reports/preflight.json) · [page-fix · 1 项](reports/page-fix-afedf75a70bb.json) · [build · 6 项](reports/build-cb309902e59c.json) · [functional · 33 项](reports/functional-39aa499b99db.json) · [visual · 21 项](reports/visual-2c89e2578797.json)

| 席位 | 问题 | 级别与判断 | 原始依据 |
|---|---|---|---|
| functional | I15 | P1 · fixed | 1440×900 启脚本，点击、键盘和片段三路均保存并恢复 3202，焦点在当前图容器。Tab 到图滚动区，页面移至 3086，框顶 70.875。Space 到 3989 未展开，Enter 保持 3202 零下载。无锚点 3202 不变，H3 回到 2363，Enter 无下载，Tab 到图。 |
| functional | I16 | P1 · fixed | 启脚本，320/390 源码 H2 顶 80.58/80.70，Space 不开，另一路 Tab 到来源。反向 Tab 可见、Space 开、Enter 关、再 Tab 和 Enter 真下载。-77 部分遮挡及 -80 只遮轮廓均转标题，-84 净距 1.58/1.70 时保留讲义可操作。另见禁脚本 I17。 |
| functional | I17 | P1 · open | 两种入口复测，页首路径 summary 高 44，三宽顶分别 −0.34、0.125、−0.31，中心命中 header 后代，焦点环和文字全不可见，仍可触发。源码反向路径启脚本窄屏净距 0.80/0.28，禁脚本变为 −70.34/−69.88。原生折叠焦点不应依赖运行时，违反 LDS DESIGN.md 和 D04、D08。 |
| visual | I15 | P1 · fixed | 1440×900 按原路径在时间线手动下移 410 再经源码后退。鼠标、键盘均留在 3202，阅读起点为相邻图，Tab 到图区 y=3086，框顶 70.875。无锚点返回后 Enter 未误下载，H3 路径保留 2363，焦点移到可见事务段，Enter 无下载，Tab 至邻图。原离屏激活和跳到来源均未重现。 |
| visual | I16 | P1 · fixed | 320/390×900 答案至源码、刷新、后退、Tab 讲义再前进。焦点在源码 H2，顶分别 80.58 和 80.70，距 65px 顶栏下沿约 16px，下一 Tab 为来源索引。边界偏移 77/80 时摘要轮廓不足，Space 未开讲义。84 时余量 1.58/1.70，保留摘要并能打开。反向 Tab 亦露出整框。 |
| visual | V01 | P3 · suggestion | 控件本体、全文、三角和三边焦点明确，下一 Tab 落在可见来源链接，逆向返回与 Space 收起正常。属轮廓完整度建议，与 I16 的整项被遮及误操作不同。 |

## 授权与版本

原运行 [mbi-20261214](blocked-20261214/run.json) 仍为 S7 Blocked，预算 3/3。旧版 [诊断 HTML](blocked-20261214/01A.html)、[独立裁定](blocked-20261214/audit/mbi-focus-adjudication.md)及[原提交完整记录](https://github.com/linko-zhao/modern-backend-infrastructure/tree/3ef2c3f074bde6beaa1ab1cbba3af8bc84d5b818c9a68c58c91a17127feddb0c/docs/acceptance/01A)均保留。历史报告中的相对仓库引用按原提交解析。

本次针对已有 Content Ready 候选追加一次页面整改，运行 `mbi-01A-20261215`，页面预算 1/1。S1 重核原始授权、前置、主线和已封存的 S1–S5 输入及双审。原 [教学审查](blocked-20261214/reports/teaching-4f1aa78447dc.json)和[技术审查](blocked-20261214/reports/technical-2355743d1bd0.json)仍对应同一候选。保留教学 P3 建议 T-DING-01。未修改正文、图解、Source v1、绑定、实验、固定 LDS v0.1.0 或正式入口。

| 对象 | 标识 |
|---|---|
| main | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| 候选提交 | `822aae37a10acb4384746e0555433e4c024c9821e391d664de631f20adaec186` |
| 候选 ID | `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` |
| 重建提交 | `0eff8415faa0de9c7e6d2710a2efccb29a0e5d021c41fa909a96a0dc400b8d4f` |
| 当前页面 ID | `4ad970c0bee04e5770707638bce43d64eba0acf026699e537471459e93d9b1ca` |
| 当前 HTML SHA-256 | `6efa08e9bb03e4ae2f906d2da39b7dbf026c2d0db5e999393546783255550bdf` |
| 字节数 | 147909 |
| 运行记录 SHA-256 | `950a6b1a571ce35218b0ba00d124b4e8e7bdf53e04fd86be0a1e831f3470784a` |

## 证据与复核

页面上的旧版测试日志副本仅去除行末空白，未修改原始证据。禁用脚本的补充复现与测试保存在证据包 supplementary/ 下。将[原始证据包](evidence.zip)和所有截图包解压到同一目录。报告中的相对路径从 `mbi-01A-20261215/` 起算。收件记录、脚本与命令保留于证据包。原运行材料位于 [blocked-20261214](blocked-20261214/)。在本目录运行 `sha256sum -c SHA256SUMS` 可校验交付文件。

[截图包 1，327 张](captures-01.zip) · [截图包 2，229 张](captures-02.zip) · [截图包 3，18 张](captures-03.zip)

由同一 Codex 主控在仓外执行一次性[锁交接与授权核查](reports/bridge-review.md)，保留旧运行、冻结新预算并调用仓内 Session 派发整改。触发追加授权的操作未实现为通用 CLI 子命令。后续收件、构建、双审汇合按现有生产入口核验，S7 阻断后没有执行 S8，派工回执按平台实际返回登记，无平台签名。仓外脚本是本次记录，禁止重复初始化。原环境可用 `python3 scripts/course.py status --root /workspace/work/supplement --run mbi-01A-20261215` 查询。跨环境请依据封存文件、版本和摘要复核。

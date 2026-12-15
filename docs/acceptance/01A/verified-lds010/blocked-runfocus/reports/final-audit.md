# 01A 补充整改后独立交付核查

**I17 关闭。01A 仍为 S7 Blocked，保留 Content Ready 和 Built。** 启用 JavaScript 后，键盘移到页末 RUN 时整条焦点底线落出视窗，D04 必检项未通过。无脚本整改授权已用完。当前文件只供诊断，未达 Verified，未进入 S8，未发布。本核查不代签生产交付。

## 实物和独立复现

2026-12-15 UTC，/root/static_final_delivery。从 MBI 仓根加载 staticplus/env.sh。对仓外 for-delivery/01A.html 单文件实际运行，Node v24.22.3、Playwright 1.56.1、Chrome for Testing 151.0.7922.34，断网 file://，原生 100%。只用键盘操作，DevTools 读取状态。执行命令与输出可在同级 final-audit/ 核对。

- 执行 `node /workspace/work/plus/static-check/test_noscript_focus.mjs --html "$S/for-delivery/01A.html"`，脚本与 d9b78bb 中的专项测试逐字节相同。8/8 通过，输入不变。包含页首讲义入口、从来源索引逆向回讲义、Space 或 Enter 开合及恢复。见 noscript.jsonl、noscript/。
- 执行 `node "$D/probe.cjs" "$S/for-delivery/01A.html"`，S 为 /workspace/work/staticplus，D 为其 final-audit 子目录。从 #源码与证据 连按四次 Tab 到来源索引、API、DDL、RUN。Enter 展开，Tab 到链接，Shift+Tab 回 RUN，Space 收起。反向四次到讲义，Space、Enter 验开关。六组共 84 次落点，焦点中心均命中，未见页面异常或外部请求。见 probe.jsonl、verify.log。退出 0 仅表示已确认记录和预期差异。

| 宽度 × 900 | RUN 余量，开脚本 | RUN 余量，禁脚本 | 讲义逆向焦点框与顶栏净距，开 / 禁 |
|---|---:|---:|---:|
| 320 | −4.203 | +3.938 | 223.797 / 259.656 |
| 390 | −3.516 | +3.641 | 223.281 / 259.125 |
| 1440 | −4.172 | +3.609 | 29.469 / 21.688 |

余量按视窗高度减控件底坐标、3px 偏移及 2px 线宽计算，单位 CSS px。RUN 初抵、展开和收回三种状态相同。首次到达剩余滚动量为零。逆向回到展开的 RUN 一度四边完整。目视核对 390-js-run.png、390-off-run.png 和 320-off-i17.png，脚本开启时三边、文字和三角仍可辨认，禁脚本时四边均完整，讲义焦点清楚。这与旧版视觉席 V01 的可辨性观察相符。按 design.md 第 481 行，能操作仍不满足焦点不裁剪。接受 outline.md 的 P2 裁定并保留历史 P3 异议。阻断依据是适用硬检查失败，不能只看严重度或 smoke 退出码。对 D08 的口径差异保留各报告原判，不推导整页 WCAG 结论。

## 证据链与两轮双审

- 核对 AGENT.md、production 1.0.0 及 domain、records、mbi-cli，回读 bridge-review、engineering-review、outline、automation、parity 和三次 01A 运行。早期核查记录止于各自断点，本轮最终以 mbi-01A-noscript-20261215/run.json 为准，SHA-256 为 `231c9011a8cbb1181e9c11bcfb4807eab25e031672fe1b7024ccce3802628680`，8 项任务、26 条决策。旧两根页面用量 3/3、1/1 均未重置。本轮 1/1，仅一次 fix。内容 0/3 不授予改稿权。重新核证 S1，未重做内容双审。
- 候选 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`。三根同一份 822aae3 的 15 项冻结文件。Source v1 至 e7a7e96、610d84c 只变顶层状态。原 teaching-4f1aa78447dc、technical-2355743d1bd0 均通过，保留 T-DING-01 建议。核对 review.md 七处本地引用落点，历史 Markdown 记录不作为页面通过证据。
- page-fix-f518c5758a29 仅获一项模板写权，57d12da 增无脚本 CSS，d9b78bb 单列专项测试。build-9320ffa66234 的 npm ci 离线成功，13 条命令均退出 0，C01–C06 通过。42 项构建输入仅 build-markdown.mjs 有差异。与 7ca68cd 的旧页逐字节比较只新增 565 字节无脚本样式。复算页面 ID `c92f47ae75a0a57536802c5adf6758e23dc73a16e2569fe08367ff0f67e7ff7b`。preview.html、repeat.html、四席单文件和交付页相同，148474 字节，SHA-256 为 `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2`。
- 四席均有不同任务、回执、同版输入和实测证据。核对各席 browser.json、日志、截图摘要及缩放记录，涵盖断网、三宽、断点、键盘、减动、禁脚本与原生 200%。两功能席 smoke 均通过。以下按原报告逐项列失败，其他检查均报通过，含 no-js。

| 任务 | 未通过项 |
|---|---|
| functional-3738f4f7d0ff，33 项 | C07、C08、T12、D04、D10、keyboard |
| visual-703c6cfa9ef5，21 项 | C07、T12、D04、keyboard |
| functional-b55a1afeb37f，33 项 | C08、T12、D04、D08、D10、width-320、width-390、wide、keyboard |
| visual-9065433b5f08，21 项 | C07、T12、D04、D08、D10、keyboard |

首对均确认上轮 functional-39aa499b99db 的 I17 已修复。I18 与 V18 分别进入台账 I2、I3，同一处启脚本页尾余量不足。page-fix-ccaf979dc7d4 是同轮 trial，仓内写集为空。隔离 8px、6px 方案均可露出底线。1440 宽向上 8px 再反向和正向聚焦时，8px 版距底 3px、目录停在理解验收，6px 版距底 1px、回到源码与证据。见该任务 evidence/compare.log 第 27、57、87 行。两方案均未纳入构建或交付。新双席复核原页，I2、I3 均 open。需另获启脚本呈现修订权限和预算，联测页末目录、历史及两种脚本模式，重建并全新双审，通过后方能进入 S8。

## 双仓边界

独立运行 protection.sh、seals.py 和 verify.py 均退出 0。seals.py 由同轮 automation/readback.py 扩展到封存断点，复算四运行的身份、Git 原件、任务包、直接证据、报告、浏览器和构建记录，60 个入账身份互异。另验本轮 schema、实际交付字节与实测差异。按固定 Git 提交核对 MAR L01、MBI 原及第一次补充清单，分别 72、89、131 项通过，含历史 run.json 与 HTML。证据见相应 .log、.exit 和 SHA256SUMS。

2026-12-15 01:55 UTC，git ls-remote 两仓 main 与本地跟踪引用一致。MBI main db9ad744，工程远端 7ca68cd，本地 d9b78bb 领先两次提交。MAR main 159ba6fc，工程远端与本地均为 65c97cb。两个工作区当时干净。正式入口、归档、工作流、MBI labs 和 vendor、MAR 运行时保护路径对主线无差异。MBI 发布索引实测 0/96，MAR manifest.units 为空。MAR 既有 L01 为 S8 Completed、Verified，delivery-72ce643816ad 通过，未发布。仅复核其封存证据，未重新运行 MAR 浏览器。

本席没有执行生产 CLI、改动两仓或运行状态、提交、推送、发布或操作调度。未核后续封装与推送，未重新开展全部 T/C/D、外部来源、原生缩放或逐图评分。01A 仅有 L1 教学轨迹，未取得 L2、未执行 L3。未验证其他引擎、读屏、平台签名或真实上下文隔离、常驻无人执行、跨机恢复和外部调度状态。原始派工与历史授权按现有回执和记录核对。双仓公共流程相符不代表两课均已交付。

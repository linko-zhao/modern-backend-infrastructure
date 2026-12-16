# 双仓公共生产流程增量独审

**本次未发现新增 P0 或 P1 一致性缺陷。** 两仓公共控制器、预算和恢复规则、发布拒绝行为一致。MBI 两次补充授权由同一主控分别交接，不能据此认定 CLI 支持追加轮次。当前 01A 只核至 S7 已派双席，未判定 I17 关闭、Verified 或 S8 交付。

核验时间为 2026-12-15 01:35 UTC。MBI 取 `d9b78bb347d046527b9bc444ce9dea33b162fd1309f6d170ff7d17c9b1cfbdf6`，MAR 取 `65c97cb0345a5c7ffcfa3bbe91b83470afacb9e1`。历史路径按各自提交解析。下文文件摘要均为 SHA-256。

## 生产入口与权限

- MBI 的 AGENT.md、MAR 的 AGENTS.md 均指向 production 1.0.0。两仓 docs/production 下的 README、prompts、records、两个 schema、用例、夹具、检查器和 tests.md 共九份相同。controller.md 仅领域手册链接有别。两仓公共夹具和七份 Python 公共测试相同。scripts/course.py 摘要为 `ddef7e06efe0cd750f3453f9f09181e90e468a0e503eb032d774d1e73ccc52c1`，course_engine.py 为 `26685e732b378f2189ead5cb0c043c11d0a7e6f17a2fdc09fdc215ce3d56bc6a`。
- 按 course.py 的 start、merge、advance，常规首次运行要求独立 S1–S3 四份交接。S4/S5 同一候选双审汇合后逐次登记 Reviewed、Content Ready。预览须经 S6、S7、S8。两席完整通过并处理开放问题才可 Verified，独立交付审查通过才可 Completed。实际派工、身份与原始授权核验、专业裁判依赖 Codex 主控。MAR 取 R0、Go 和固定场景，MBI 取 Source v1、订单证据和 T/D 门禁，各自通过 course_domain.py 接入，领域检查不互相替代。
- MBI 从 `3ef2c3f` 至 `7ca68cd` 在验收目录外仅改片段脚本、历史导航专项及 content/STATUS.md。原验收树迁至 blocked-20261214，前后 Git 树同为 `c73fc95ef426672779c8edf82f84c1144cb7bea9e505f0f898db3d64a7d867ce`。其后 `57d12da` 只在 build-markdown.mjs 增加 11 行无脚本 CSS，`d9b78bb` 单独新增 160 行 test_noscript_focus.mjs。未改控制器、适配器、规范、候选、LDS 或旧门禁。MAR 无对应增量。
- 两仓 `git diff --check origin/main...HEAD` 均无输出。本地 origin/main 与各运行 mainCommit 一致，分别为 MBI `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`、MAR `159ba6fcda64f2e17c89404b90fff258d98acc86`。两仓相对主线的正式入口、发布清单、归档、工作流及 MBI labs、MAR Runtime 未见变更。MBI published-lessons 为空对象，MAR manifest.units 为空数组。四份运行均为 preview，发布与调度位均为假，publicationStatus 均为空。import_auth 拒绝 publish，restore 遇发布记录要求先对账，course_engine.workspace 核授权与保护路径。

## 运行证据与预算

| 运行 | 截取状态 | 内容 / 页面已用 | 任务回执 | 决策 | run.json 摘要 |
|---|---|---|---:|---:|---|
| mar-20261214 | S8 Completed，Verified | 1/3 · 2/3 | 23 | 79 | `13f133ad7690ec2334f5eadff9e8d54514a27b530bd9df3056a86ddfb123e909` |
| mbi-20261214 | S7 Blocked | 0/3 · 3/3 | 24 | 77 | `e52498ea6b3da22fc8e1e0ff7cee5944541220fbf1be1b39fb69e2dd225f157b` |
| mbi-01A-20261215 | S7 Blocked | 0/3 · 1/1 | 5 | 17 | `950a6b1a571ce35218b0ba00d124b4e8e7bdf53e04fd86be0a1e831f3470784a` |
| mbi-01A-noscript-20261215 | S7 Running，Built，双席未汇合 | 0/3 · 1/1 | 5 | 13 | `1e6f0f8b5dd826e6ea2b614557c9beb2071f92f6678d394a4df702ce351188c7` |

从各运行根读取原件，当前行按 history/ 下同摘要快照复核。四份运行均通过 Draft 2020-12 模式校验。复算全部候选与页面身份、清单所指 Git 字节、HTML、checkpoint、授权清单、决策引用、任务产物及报告中检查与发现的直接证据摘要，均吻合。四份任务表中 57 份回执的派工摘要、标识及 fork_turns 均对应，57 个身份互异。前三份运行原件与封存副本相符，在对应提交的 L01、01A/blocked-20261214、01A 目录执行 `sha256sum -c SHA256SUMS`，分别 72、89、131 项通过。

MBI 三次均锁定 `822aae3` 的 15 项候选，ID 为 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`。原三轮可写整改后另有一次同轮 trial，写集为空。第一次追加只给 page-fix-afedf75a70bb 片段脚本写权，I15/I16 经复验关闭后留下 I17。第二次只给 page-fix-f518c5758a29 的 build-markdown.mjs 写权。两次均单独派发，round 1、trial false，测试提交与整改分开。

本轮 build-9320ffa66234 的 13 条命令退出码和日志摘要均核对通过。两份输出字节相同，148474 字节，摘要 `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2`。与上轮末页相比，42 个构建输入只变更上述 CSS 所在文件。functional-3738f4f7d0ff、visual-703c6cfa9ef5 分别取得 33、21 项检查，同绑页面 `c92f47ae75a0a57536802c5adf6758e23dc73a16e2569fe08367ff0f67e7ff7b`、同一候选及 I17 P1，均无仓内写权。检查数量仅表示派工要求。

## 一次性授权与恢复

course.py 的 restore 拒绝给已有运行重定授权、目标或轮数。handoff 用于同一运行更换主控。两次补充均由原主控在事务锁下转移课锁、重新核证 S1，并以同版同候选的有效证据保留内容结论。本轮授权原件摘要为 `34bf570590aa273c626f5fbd0105785199f5bbeb82d82a94a44ae68eab1b7505`。authorization/handover.json、preflight/transition.json 与旧断点记录了停写、无在途、旧预算和原发现 functional-39aa499b99db/I17 对应旧台账 I3。仓外 start.py 建立独立记录，显式记入本轮 0→1 并调用 Session.dispatch、save，后续绑定、收件及构建使用原生 CLI。旧运行保持只读。

恢复须指明本轮 runId，保留原环境、锁和三根证据，不能重跑一次性初始化。新断点不递归重验全部旧运行，交付席应按原根复核引用。writeRoots 包含相对主线的既有工程差异，单靠它无法表达仅 CSS 的追加授权。应同时核对原文、任务包、实际差异及仓外收件限制。内容 0/3 不授予内容写权。c.py 遇开放内容根因会在收件前停止，主控仍需保留阻断记录。若本轮 P1 未清，页面 1/1 下不得再开可写整改。

## 隔离复测与历史对照

分别从指定提交导出公共脚本、测试及生产规范，按 MAR SHA-1、MBI SHA-256 初始化独立临时仓库。使用 Python 3.12.14、jsonschema 4.26.0 和 `COURSE_TEST_TRACE=1`，用 `python3 -B` 执行以下项目。两仓均退出 0，标准输出逐字节相同，且与 final-regression/outputs.zip 对应输出或同名测试行相符。

| 本轮项目 | 结果 | 标准输出行数 | SHA-256 |
|---|---|---:|---|
| docs/production/check.py | 102 条参考判定通过，另含结构校验 | 171 | `ca7ef62604180a5f8baa63390d97ee89524672b0fb029cfb4a42add02c7f8cb3` |
| tests/test_production_contract.py | 77 条可比，25 条跳过 | 102 | `c87875c85e51eabe47c20f10a496b7ad544f6f5a0bbc835fb289dd47f4a69467` |
| tests/test_budget_guard.py | 3 项通过 | 58 | `690ad5e6f5e3d5417fcaa342a9593cc50453c5be49c4acfd5208a367e13c3523` |
| tests/test_course_recovery.py 选测 | 3 项通过 | 23 | `aca67caf2405dd21873736dd1dd4858d0f1912b2b00ddb8dfe28e0bfb910dc25` |
| tests/test_course_cli.py 选测 | 1 项通过 | 2 | `3c051f5afce99ca5d8e91e4140618af0ca4fc79b3498ae672d4c138696804e2a` |

恢复选测为 Recovery.test_earlier_seat_invalidated_once_after_repair、test_lock_identity_and_documented_handoff、test_recover_preflight_only_after_restoring_original。发布选测为 CourseCLI.test_14_publish_unsupported_even_when_allowed，授权位为真仍在 S1 返回 3，未派工。预算组覆盖两类超限断点拒绝和达到双上限后正常复验。映射跳过为 C 类上下文和槽位 6 条，G 类外部裁决及无法区分耗尽的拒收 3 条，D05–20 正式发布协议 16 条。

另逐字节对照历史双仓 44 项六组 914 行，以及止险修订后 containment/ 两组 99+90 行。旧 44 项输入摘要中仅 course.py、test_trial_stop.py 与现版不同，修订版 containment/ 的八项输入均匹配现版。此次单独实跑 CLI 共 7 项 83 行，未将历史测试累计为本轮实跑。

## 分级与未核边界

- **既有 P1 写权差异已按范围复核。** 原始 audit/parity.md 所记 MBI 旧三次各 20 项写权仍按历史保留。audit/scope-recheck.md 已复验修复。当前两仓均有 page_fix_inputs，新的两次补充各仅一项写权。
- **既有 P2 文档歧义仍在。** MBI domain.md 第 97、105 行直接列出 npm test 且称不含浏览器。现行 mbi-cli.md 第 55–59 行和实际构建使用隔离副本的 `python3 -B scripts/course_domain.py --regress`，设置 Playwright 模块时有条件式合成回归。不能在生产检出直接执行旧示例。
- **P3 记录提示。** 中断前置与补派使用同一前置目录名。已核 authorization/preflight-dispatch-map.json 两次派工、回执和任务头摘要，只有新身份的报告导入。离线核对须按摘要区分，未将中断尝试计作完成任务。
- 未对真实运行执行 course.py，未启动浏览器、重跑实际构建、查询实时远程主线或验证平台签名和实际隔离。未核本次 S7 实测、S8 结果、全新机器或主控重演、正式发布事务及外部调度。公共夹具替换领域适配器，不能证明课程质量或外部环境能力。

# 01A 页尾 RUN 整改 · 双仓公共流程独审

**截至本次取证，未发现新增 P0、P1 或 P2 公共流程缺陷。** 两仓现行公共控制器、引擎与共同用例逐字节相同。MBI 从开工提交到重建提交只增加页尾留白样式和一份独立专项回归，未改变生产状态、预算、恢复或发布规则。真实 01A 取证止于 S7 双席已绑定。这里不裁定 I18/V18 关闭、Verified 或 S8 交付。

## 范围和依据

2026-12-15 UTC，依据 MBI 的 AGENT.md、MAR 的 AGENTS.md、两仓 docs/production 下的 production 1.0.0 契约、角色、记录、模式、控制手册与领域说明。对照各自验收目录中的 README、dual、历史独审，特别是 MBI 的 reports/parity.md、bridge-review.md、final-audit.md 与 MAR 的 audit/parity.md、scope-recheck.md、idempotency-recheck.md。历史路径以各自原提交为准。

| 对象 | 核验提交 | 本地 origin/main |
|---|---|---|
| MBI | `053f96b4b2daebae7ca9f9e91e4e18f69278f465742bfba051be14d46fa2c1aa` | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| MAR | `65c97cb0345a5c7ffcfa3bbe91b83470afacb9e1` | `159ba6fcda64f2e17c89404b90fff258d98acc86` |

MBI 开工点为 `caf94b029c3983b6bc490b9cef4df1128909787c6c5e552a1135c3c62c110a44`。第一笔 `6267b93` 仅在 templates/lesson/components/build-markdown.mjs 第 76–79 行增加启用脚本时的样式。第二笔 `053f96b` 仅新增 193 行 tests/test_run_focus.mjs。该测试独立调用，不接管已有门禁。样式在共享 Markdown 模板上给正文区末尾增加内边距，使用已有描边、偏移与边框变量。作用域覆盖采用该模板且启用脚本的预览，未按课号硬编码。未触碰无脚本规则、运行时脚本、候选、LDS 固定资产、测试旧断言或通用执行代码。实际构建物相对开工版仅插入相同的 235 字节样式。

## 两仓行为与保护

- 两仓 docs/production 中 README、prompts、records、tests、两份 schema、cases、record-fixtures 与 check.py 共九份相同，controller.md 只差领域操作手册链接。公共夹具和七份公共 Python 测试相同。scripts/course.py 的 SHA-256 为 `ddef7e06efe0cd750f3453f9f09181e90e468a0e503eb032d774d1e73ccc52c1`，course_engine.py 为 `26685e732b378f2189ead5cb0c043c11d0a7e6f17a2fdc09fdc215ce3d56bc6a`。MBI 以 Source v1、订单证据和 T/C/D 为专业输入，MAR 以 R0、Go 证据和固定场景接入。领域适配器及实测需各自核证。
- course.py 的 start、merge、advance 与 course_engine.report 要求普通新运行导入独立 S1–S3 四项前置，冻结候选并汇合双席，依次登记 Reviewed、Content Ready。预览必须完成 S6 双构建，S7 同一页面双席通过且无未处置开放问题才能记 Verified。S8 交付独审通过才记 Completed。仅内容目标跳过 S6、S7。
- 由根因决定修订预算。remediate 优先处理候选，页面可写集只取适配器许可的非候选输入，再与授权求交并排除保护区。repaired 将派工后差异和非忽略未跟踪项与任务包逐项比对。可写轮在派发时扣减，补派、重建与复验不重扣。P0 必须先止险。达到上限仍可复验，P0/P1 不得借用另一类预算。仅剩 P2 时允许空写集隔离试修，同一问题试修后仍开放即阻断。
- act、restore、audit、recover 与 run_command 核对同一控制者或交接凭据、运行摘要、授权、预算、主线、输入与历史证据。拒收后补派须换任务和身份，不能丢弃未解决的发现。失败构建保留原尝试与日志。受保护的未决问题先恢复原件，其他变化从最早失效点重审。止险凭证顺序重交时，同一阻断与状态不重复写决策。
- import_auth 对 publish 直接拒绝，restore 对含发布状态或发布决策的运行要求只读对账。实际夹具 test_14 在 allowPublish 为真时仍得到 S1 Blocked、退出码 3、无待派。workspace 检查主线差异、非忽略未跟踪项及保护区忽略项。两仓 git diff --check 通过。核验提交相对各自主线的正式入口、归档、工作流及 MBI labs、vendor、MAR Runtime 无差异，所查保护区无未跟踪或忽略输出。MBI published-lessons 为空对象，MAR manifest.units 为空数组。未查询在线调度。

## 真实运行与本次授权

取证脚本为证据包中 parity/audit.py，运行记录回读见 checkpoint.log，audit.log 另存 S6 中间状态。五个运行均通过 run.schema.json 校验，均限 preview，发布、调度权限为假，发布状态为空。复算历史快照、断点与授权、任务包、决策引用、已收件报告的直接证据、候选和页面 ID、对应 Git 输入及 HTML 摘要。65 个入账回执的身份字段互异，派工摘要和 fork_turns 均匹配。该检查不能认证平台身份或独立上下文。

| 运行 | 截取状态 | 内容与页面用量 | 任务 / 决策 |
|---|---|---|---|
| mar-20261214 | S8 Completed，Verified | 1/3、2/3 | 23 / 79 |
| mbi-20261214 | S7 Blocked | 0/3、3/3 | 24 / 77 |
| mbi-01A-20261215 | S7 Blocked | 0/3、1/1 | 5 / 17 |
| mbi-01A-noscript-20261215 | S7 Blocked | 0/3、1/1 | 8 / 26 |
| mbi-01A-runfocus-20261215 | S7 Running，Built，待汇合 | 0/3、1/1 | 5 / 13 |

前三次 MBI 运行及 MAR 的 run.json 与 HTML 均与固定提交封存字节一致。按 Git 原件核对 SHA256SUMS，MAR 72 项、MBI 开工版及其两层历史分别 161、131、89 项，嵌套清单分开统计。四次 MBI 运行共用 `822aae3` 的 15 项候选，ID 为 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`。每次追加都保留上一页面身份和独立旧账。

本次授权原件摘要为 `112fd7953ff1b89edaccb417a0c222badcc5a641c6847f28ff00c49d07d8f098`。核对 authorization/handover.json、preflight/transition.json 与仓外 lock.py、start.py、c.py。原主控在事务锁下移交课锁，记录旧运行停止且无在途写入，重核 S1 与同版内容结论，沿用原教学和技术报告。上轮 I17 已关闭，I2、I3 分别对应功能 I18 与视觉 V18，共同进入一轮整改。原运行未被重定义，追加预算依赖主控一次性衔接，通用 CLI 无此命令。

初次派工快照 `6e332aa2c415ff60d34f2f98cfebf75af8ca0620a194b3213fdb1d9c38f3bddc` 已登记唯一 fix 和页面 1/1。page-fix-b194e8b73f3e 的 round 为 1，trial 为 false，写权仅上述模板。专项测试不在整改席写集内。S6 的 build-e75496709a1c 中 13 条命令退出码和日志摘要均符合记录。42 个构建输入中仅上述模板有变化。两次输出相同，148709 字节，摘要 `9680ae8a047e85a6c473fd384ab039cc154302320a481edafde29ca8f78edf24`，页面 ID 为 `d34ae14172ba6af8eef94b0c5626bd2bc3c70de82b3f239421bb62640192f07a`。本席只回读构建证据。

2026-12-15 02:20 UTC 取证锁定 history/ 下 `75b8ebd3f8f1be22b08362624bb1bdde78516069ff8b0bc8966a8589572e514e.json`。functional-29fac88e1c7e、visual-1f807f1812e5 各有 15 份候选输入及同版单文件，均无仓内写权，分别要求 33 和 21 项检查，并复核 I18、V18。数字仅表示任务要求。此后结论以最新运行及独立报告为准。

## 隔离复跑与历史数据

`parity/run.sh` 从表列核验提交分别 git archive 导出脚本、生产规范及测试。临时外层仓按 MBI SHA-256、MAR SHA-1 初始化，各用例另建隔离仓库和记录根，运行真实控制代码与合成适配器。环境为 Python 3.12.14、jsonschema 4.26.0、Git 2.56.1。以下均使用 `COURSE_TEST_TRACE=1 python3 -B`，入口相对临时仓根。逐组核对退出码、断言与标准输出，CLI 轨迹包含用例、命令、退出码、阶段、运行状态、四轴、双预算和待派角色，排除路径、随机 ID 和计时。

每仓六组独立进程 CLI 共 44 项，逐条 916 行。另做规范自检与控制器映射。两仓各组均退出 0，各对标准输出逐字节一致。逐条计数见 compare.log，实际脚本、输入摘要、标准输出、标准错误与退出码分别保存在 parity/ 下。

| 入口 | 每仓结果 | 输出行数 |
|---|---|---:|
| tests/test_course_cli.py | 基本流程、拒收及发布保护 14 项 | 327 |
| tests/test_course_recovery.py | 失效顺序、锁交接与原件恢复 7 项 | 80 |
| tests/test_course_retry.py | 重试与证据保全 8 项 | 206 |
| tests/test_budget_guard.py | 内容和页面上限 3 项 | 58 |
| tests/test_course_followup.py | 残留复验、补证与负面结论 8 项 | 146 |
| tests/test_trial_stop.py | 隔离试修上限、止险与幂等 4 项 | 99 |
| docs/production/check.py | 102 条参考判定及模式、结构检查 | 171 |
| tests/test_production_contract.py | 77 条可比，25 条未完整覆盖 | 102 |

映射中 C 组 38 条可比，6 条需外部上下文或槽位信息。G 组 23 条可比，2 条缺外部裁定，1 条不能区分耗尽与普通拒收。R 组 12 条可比，在途情形只核先阻断对账。D 组 4 条可比，16 条正式事务缺少本地实现。规范自检与映射共用同一组输入，不能把 25 条跳过当作通过。

另用 history.py 比对两仓历史 final-regression/outputs.zip。旧基线 44 项 914 行，后续修订版 containment/ 两组 99 和 90 行，两仓逐组一致。本轮完整复跑前五组与旧输出吻合，末轮组与修订版 99 行吻合。相比旧 97 行新增同一 P0 止险凭证重交及再恢复两次调用，见两仓 tests/test_trial_stop.py 第 106–115 行。历史行数不并入本轮计数。此前独立脚本的额外故障注入和领域适配器测试仍沿用原报告，未在此重做。

## 分级与未覆盖项

- **既有 P1 在本次派工未复现。** 原 MBI 三轮各 20 个可写路径的历史记录保留。MAR audit/scope-recheck.md 已复验限制写集的工程修复。现行两仓均有 page_fix_inputs，MBI 常规清单限 7 个预览源，MAR 只取生成入口与呈现模块。MBI 历次三轮补充授权各仅一项实际整改写权。旧原运行与无脚本轮各一次末轮隔离试修，均为零写权。
- **既有 P2 文档歧义仍在。** MBI docs/production/domain.md 第 97、105 行直接列 npm test 且称不含浏览器。scripts/test-template.mjs 第 89–96 行会写删旧课地址，scripts/test-markdown.mjs 第 103 行按 Playwright 模块环境启用合成检查。应按 mbi-cli.md 第 55–59 行在一次性副本回归，本次 S6 第八条确为 `python3 -B scripts/course_domain.py --regress`。文档未改，本次未直接运行 npm test。
- **恢复限制。** writeRoots 覆盖分支相对主线的既有工程差异，无法单靠该字段证明仅改 CSS。本次结合原文、派工包、实际差异与收件封装核对。本轮内容 0/3 不授权内容改写，仓外 c.py 在开放内容根因时先停止收件。页面已用 1/1，不能再开可写轮。恢复须使用同一 runId、环境、锁和有效证据，不能重复初始化。CLI 不递归核证旧运行，须保留历次原根并独立对照。
- 本席未对真实运行调用 CLI，未重做真实构建、浏览器、领域专业验收、全新主控或跨机恢复，未验证实时远端、平台签名、并发崩溃、正式发布事务或外部调度。未修改两仓或运行原件。历史交付结论仅按封存记录引用。

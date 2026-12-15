# 01A 补充授权的自动化真实性核查

**结论限于 S7 两席均已接单的断点。** 确认本次授权有独立 S1 核查，页面整改只记一次，换人重建、自动生成同版双审任务、分别绑定两席。未见主控代签、旧页面意见放行、再次占用可写轮次或正式写入。实证支持 Codex 主控在已授权范围内组织专业席位、由 CLI 校验和推进。独立的常驻无人执行、从零选题创作和跨运行自动追加授权均未实现。

本席为 `/root/static_authenticity`。2026-12-15 UTC 核查 `AGENT.md`、`docs/production/` 中生产契约 1.0.0、领域与记录规则、提示词、控制器及 MBI 手册、验收方法，对照两仓执行器、原双仓自动化审查和三个 01A 运行。最新采样点为 `mbi-01A-noscript-20261215/history/1e6f0f8b5dd826e6ea2b614557c9beb2071f92f6678d394a4df702ce351188c7.json`。13 条决策，S7 Running、Content Ready、Built，验证与发布均为空。此刻 I17 为 P1 open。**本记录不判断本轮浏览器结果、I17 关闭、Verified 或 S8。** 后续进展以更新断点及各席原件为准。

## 版本与实核范围

| 运行 | 任务 / 已完成报告 | 实核状态 | 内容、页面用量 |
| --- | --- | --- | --- |
| mar-20261214 | 23 / 22 | S8 Completed，Verified | 1/3、2/3 |
| mbi-20261214 | 24 / 24 | S7 Blocked | 0/3、3/3 |
| mbi-01A-20261215 | 5 / 5 | S7 Blocked | 0/3、1/1 |
| mbi-01A-noscript-20261215 | 5 / 3 | S7 两席在途 | 0/3、1/1 |

- MBI 工程起点 `7ca68cd125992300cc5c309f8ec25fc90acd0683c73af0392000901be3344daf`。CSS 提交 `57d12da987b74abea461d63329406f0920396336e8d0ec1f9d4530f39302ecfe`。独立专项测试提交及重建版本 `d9b78bb347d046527b9bc444ce9dea33b162fd1309f6d170ff7d17c9b1cfbdf6`。本地 origin/main、`git ls-remote origin refs/heads/main` 与授权记录均为 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。
- MAR 只读对照 HEAD `65c97cb0345a5c7ffcfa3bbe91b83470afacb9e1`，封存 run.json、L01.html 与实盘记录及目标页摘要相符。两仓当前 `scripts/course.py`、`scripts/course_engine.py` 分别同字节，SHA-256 为 `ddef7e06efe0cd750f3453f9f09181e90e468a0e503eb032d774d1e73ccc52c1` 和 `26685e732b378f2189ead5cb0c043c11d0a7e6f17a2fdc09fdc215ce3d56bc6a`。领域逻辑分别实现。
- 附件 `automation/readback.py`、`automation/readback.log` 在原目录环境用 Python 只读核验，退出 0。脚本固定本轮采样摘要，依赖原 Git 历史、四个运行根和两席资料目录。逐份复算候选、页面 ID 及 Git blob，检查任务与回执、封存报告头、必检 ID、直接证据和产物摘要。10 份构建记录共 117 条命令，MAR 首建有 1 条非零，9 份成功记录双输出相同。回读 18 份历史浏览器清单的 HTML、截图和日志引用。此为文件一致性核查，未逐图评分。未调用真实运行 CLI，未操作调度平台。

## 本轮实际交接

1. `authorization/implementation.txt` 摘要 `34bf570590aa273c626f5fbd0105785199f5bbeb82d82a94a44ae68eab1b7505`。授权只追加一轮无脚本焦点修复与重建复验，目标 preview，两项权限均为 false。两次旧阻断 run.json 与开工检出内记录相符，摘要为 `e52498ea…`、`950a6b1a…`。同一主控在事务锁内检查旧断点与无在途工作，转移课锁。实际锁内容与 handover.json 的 after 一致。旧用量未改。
2. `init.py` 准备授权与 S1 输入，`lock.py` 转锁，`start.py` 核对上轮 Session、原内容双审、候选及页面，导入新 preflight，显式构造本轮状态并调用 Session 派工和保存。首次预检因中断未交结果，重派更换了身份。两条记录共用前置名称 preflight，按 `authorization/preflight-dispatch-map.json` 的 dispatch 摘要可分别核对，只有 `/root/static_s1_retry` 入账。新根的 parent 与 preflight/I17 用于追溯，原发现为上轮 `functional-39aa499b99db/I17`，旧台账 I3。
3. 三个 01A 运行的候选均为 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`，15 项 Git 原件相同。内容结论取自原 `teaching-4f1aa78447dc`、`technical-2355743d1bd0`。复用依据为同一候选及版本，前次页面结果只作问题来源。新根内 `build-cb309902e59c` 目录仅保留旧页副本。首个断点 `b17efb8c…` 已将 `page-fix-f518c5758a29`、fix 决策及 0→1/1 一起落盘。收件后 `b9ac884b…` 清空当前页面与 Built，转 S6。
4. `/root/static_build` 的 before.log 显示离线 npm ci 与 build --execute 均退出 0。13 条构建命令日志均可核对。两版页面的 42 项输入仅模板 CSS 所在文件有变化。新页面 `c92f47ae75a0a57536802c5adf6758e23dc73a16e2569fe08367ff0f67e7ff7b`，两份 HTML 及两席副本均为 `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2`。收件后 `5c4daa65…` 记 Built 并登记两席。至采样点主控 commands 目录 4 次绑定、2 次收件均退出 4，仍有待办。

| S7 席位 | 实际身份 | 回执登记 UTC | 包摘要前缀 | 必检 |
| --- | --- | --- | --- | --- |
| functional-3738f4f7d0ff | /root/static_functional | 01:34:30 | 5f445d0164b1 | 33 |
| visual-703c6cfa9ef5 | /root/static_visual | 01:34:47 | 2dfe498c03f7 | 21 |

两席在平台活动名单中同时为 running。四个运行的 57 个入账身份互异，均区别于主控。每份回执核对 taskId、工具、response.task_name、agentId、fork_turns=none、登记时序和派工摘要。检查 `prepare.py`、`seat.py` 与 `static15-functional`、`static15-visual` 实际目录。两席各有 15 项候选和同版单文件，任务包仅列匿名 I17、无仓内写权。快照、规则、smoke 和候选摘要相符，未见旧 review.md、review.json、作者或另一席身份。部分辅助探针取自历史席位的程序，复用程序不计作新实测。

两席实际目录另含与工程版本同摘要的 `docs/production/run.schema.json` 和 `docs/production/README.md`。采样时 `prepare.py` 与 `seat.py` 本身没有这两项复制步骤，重放这两个文件不能完整还原派工现场。`trialprep.py` 另列两项复制及新目录。前两脚本 SHA-256 分别为 `191f36fce86f023033630f2859e1de66703402958ae41874c7fe9a70eecc534e`、`ef9b31bf98bedfb675df57dbddb70bb65d98733cffd768015212710c2ad1b6b0`。init、lock、start、c 四脚本与同轮 bridge-review.md 所列摘要一致。

## 风险及处置边界

以下分级指自动化控制风险，未向页面双审新增缺陷或签发豁免。

**P2 · 补充授权依赖主控约束。** `preview.json.writeRoots` 包含相对主线已有工程差异。通用执行器只核对路径、身份字段、证据及状态，不能解释“仅本轮 CSS”。`start.py` 手工限定单一模板，`Session.repaired` 验证差异文件集。实查工作树干净，开工以来仅增加 `@media (scripting: none)` 样式和 `tests/test_noscript_focus.mjs`，正式入口、课件、归档、工作流、labs、vendor 对主线无差异。内容 0/3 仅为通用字段，不授权改稿。`c.py` 的标准 collect 遇 content: 开放发现或内容诊断会在收件前停止，不能保证直接调用 CLI 或其他分支也遵守这层限制。遇到越界须保全报告并核实阻断记录，禁止顺着通用分流写入。

**P2 · 运行外证据须由主控核对。** `Session.merge` 汇合当前任务报告，不能自行摄取独立工程意见或 `outline.md` 的 D04 裁定。两席任务包都要求 D04。须核实争议证据，禁止用 CLI 状态覆盖未通过的适用硬检查。若出现新 P2，预算已满时只能派空写权隔离试修，保留原产物，再换两席完整复验。未能解决的硬门禁、未清 P1 或不可补证据必须阻断。此为收件约束，不预判两席结论。

**P3 · 凭据与证据可移植性。** `reg.py`、`c.py` 按主控传入的名字拼装本地回执，CLI 可验证字段相符。当前两席、构建席与整改席可用平台活动记录交叉核对，仍无平台签名。用户原话、历史启动、空上下文、共享账户文件读取范围、实际看图行为均无法仅凭本地记录认证。资料按目录和任务约定隔离，未验证内核级访问隔离。旧根的证据链需单独回读，不能靠新根索引替代。

## 历史报告与可恢复性

- 原 `blocked-20261214/audit/automation.md` 的 MAR `39ae663d…`、MBI `50057aaa…` 均为当时 S7 的真实历史快照，决策序列是各自后续运行的前缀。旧报告的 MAR 拒收件差异仍在，`66bbb6b4…rejected` 引用空 smoke.stderr，现路径为 274 字节。该席未算通过，替补席实际给出 fail，后续有新整改及复审。
- 旧报告关于环境缺证无法补派的结论已限于当时版本。现行 `Session.incomplete_review`、`act` 与 `tests/test_course_followup.py` 允许在已封存双席无发现、无待核问题、仅有必检缺口等条件下补派。当前两包明确含 I17，不适用此例外。此处为源码复核，未重跑夹具。
- 同一断点的恢复与整套脚本重复运行须分开判断。CLI 校验原授权、摘要、锁、已收件报告与工具环境，拒绝改限额，已完成任务重复 collect 不再推进，重复绑定或执行会被拒绝。只读查询成功、构建执行成功均不代表交付成功。一次性转锁、初始化、准备目录与外部封装不具备全程幂等性，转锁与首次建档分属两次事务。恢复先核对实际锁和历史，禁止重放初始化。常规 `seal.py` 只处理六席全通过的路径，试修或阻断需另按实际记录封装。看到备用分支脚本不代表其已执行。
- 未见要求用户在已授权范围内代派席位、转交报告或逐项签字。追加预算来自用户另行授权。主控仍须操作平台、核实新增授权及工程增量、处理相互矛盾的证据、组织新席位、同步进度并封装交付。未验证全新主控仅凭单条指令两次复现、跨机续跑、进程崩溃注入、外部身份认证、发布或调度。不能据此宣称已满足 `docs/production/tests.md` 全部真实生产验收项。

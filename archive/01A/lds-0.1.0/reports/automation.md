# 01A 页尾 RUN 整改授权与自动化核查

**本轮衔接通过，核查止于整改席接单。** 独立核查席 `/root/runfocus_authenticity` 于 2026-12-15 UTC 回读四次运行。抽取的最新断点为 `mbi-01A-runfocus-20261215/history/8500d384350d4024bf73a3f98752723739cbfb920fa1693ba0f2d4bf5c485ec2.json`。当时 S7 Running，内容为 Content Ready，Built 指向整改前页面，I18、V18 均为 P2 open，验证与发布状态为空。修复结果、后续重建、浏览器验收、交付与推送以此后各席记录为准。

## 证据与版本

按 AGENT.md、production 1.0.0 流程、领域规则、提示词、记录契约和两份 schema，结合 controller.md、mbi-cli.md 及 tests.md 核查。附件 `automation/check.py` 在原检出加载 `focusend/env.sh` 后以 Python 3 执行，`automation/check.log` 记录结果，退出 0。仅调用 course_engine 与领域适配器的只读校验，未执行 course.py、构建、浏览器或调度。脚本依赖四个运行根、原 Git 对象、活动锁和外部控制器文件。解除课锁后应对照交接证据与封存日志复查，不应重建旧锁。

| 运行 | 已收件 / 已派工 | 页面预算 | 状态 | 运行记录 SHA-256 前缀 |
|---|---:|---:|---|---|
| mbi-20261214 | 24 / 24 | 3/3 | S7 Blocked | e52498ea6b3da22f |
| mbi-01A-20261215 | 5 / 5 | 1/1 | S7 Blocked | 950a6b1a571ce352 |
| mbi-01A-noscript-20261215 | 8 / 8 | 1/1 | S7 Blocked | 231c9011a8cbb118 |
| mbi-01A-runfocus-20261215 | 1 / 2 | 1/1 | S7 Running | 8500d384350d4024 |

三份旧 run.json、各任务报告和最后 HTML 与开工提交 `caf94b029c3983b6bc490b9cef4df1128909787c6c5e552a1135c3c62c110a44` 下 docs/acceptance/01A 的对应层级逐字节一致。复算六个历史页面 ID、各 42 项构建输入、每份 HTML 及双审副本，核对四卷任务头、派发摘要、回执、检查矩阵、已收报告、产物、直接证据、决策和断点引用。已收件包含失败报告。未重演历史操作或重新逐图评分。

- S1 重新核证六项通过，报告摘要 `83acdea5ab449568e1b02fc5491416d561e643f6c52bd9f6063b5ba9ad70e797` 与平台返回相符。S1 远程查询日志、main.txt 与本地 origin/main 一致，为 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。实际保护路径检查通过。索引仍为 0/96。
- 同一候选 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` 的 15 项文件与冻结提交 `822aae37…` 一致，Source v1 在第一父链仅两次迁移顶层状态。四次运行的生产规则摘要、矩阵和状态迁移记录一致。原研究、设计、作者自检、教学席 teaching-4f1aa78447dc 的 10 项及技术席 technical-2355743d1bd0 的 11 项通过。原 S5 依次决策 Reviewed、Content Ready。T-DING-01 仍为 P3 建议。此次呈现范围不影响上述内容依据。
- 旧末页 `c92f47ae…` 与本轮输入同一对象，HTML 摘要 `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2`。本轮 tasks/build-9320ffa66234 仅承接旧 HTML。原 I17 已关闭。旧 I2 来自 functional-3738f4f7d0ff/I18，I3 来自 visual-703c6cfa9ef5/V18，旧末两席均确认两项开放。transition.json 与旧断点及报告相符。新账本保留原 I18、V18，preflight 仅为证据索引。两项同因合并一次整改，D04 焦点不裁剪仍为硬检查。

## 谁完成了哪些步骤

1. 主控在仓外以 init.py 记录用户追加授权，implementation.txt 摘要为 `112fd7953ff1b89edaccb417a0c222badcc5a641c6847f28ff00c49d07d8f098`。限 01A 当前候选的 RUN 焦点 CSS、专项回归及预览证据与进度，沿用工程分支授权。发布、调度均关闭。lock.py 在事务锁内核对旧状态、预算、控制人和无在途工作，原子切换课锁。handover.json 前后值分别与上轮所有者及本轮实锁相符，主控始终为 /root。
2. start.py 另取事务锁，复查旧 Session、基线、授权与内容报告，导入本轮 preflight，用一次性代码衔接 S7、限定写入路径、递增预算，再调用 Session.dispatch 和 save。首次快照 `6e332aa2c415ff60d34f2f98cfebf75af8ca0620a194b3213fdb1d9c38f3bddc` 的三条决策附件显示页面用量 0、0、1，同次保存 fix 和 round 1。绑定未加扣。未修改旧限额。
3. 平台活动记录显示 /root/runfocus_preflight 已完成，/root/runfocus_fix 在执行。page-fix-b194e8b73f3e 的包摘要为 `ca410282da56c0485dcbf1b4274d7824bcbae011eaf435a15c802dbdd65f8d94`，02:10:45 UTC 登记，trial 为 false，只允许改 templates/lesson/components/build-markdown.mjs。绑定命令退出 4，表示仍有待办。抽查工作树仅见此文件新增启用脚本时的页尾 CSS，尚未收件。
4. 四卷 39 个入账身份互异，回执均登记 collaboration.spawn_agent、fork_turns 为 none，身份、时间与包摘要一致。上轮中断的 /root/static_preflight 另存，按派发摘要区分，仅 /root/static_s1_retry 入账。reg.py、c.py 用主控提供的名字登记工具返回字段，无平台签名。历史平台身份、实际上下文、读盘范围与看图行为无法仅凭本地回执独立认证。

## 自动化边界与恢复

- 仓内 scripts/course.py 可校验断点、回执、报告和摘要，按规则派发任务包、汇合双审、分流整改与计算门禁。CLI 不会创建平台 Agent。补充授权衔接依赖上述一次性控制器及主控判断，通用入口没有跨运行追加预算命令。转锁和首次建档分两次事务。已建档后按实际锁与本轮断点恢复，禁止重放初始化。原环境只读入口为 `python3 scripts/course.py status --root /workspace/work/supplement --run mbi-01A-runfocus-20261215`。查询成功只反映读取结果。
- writeRoots 覆盖工程分支相对主线的既有差异。Session.repaired 检查文件集，CSS 语义和新增授权仍需主控核实。整改席收件应排除测试与记录变动，专项测试另派工程任务。内容 0/3 不授予改稿权。c.py 对显式内容发现或诊断会在收件前停止，需保留证据及阻断点。不能绕过该约束借用内容预算。
- seat.py、prepare.py 设计为分目录提取候选、单席提示、测试与历史探针，实际双席隔离仍需在派工时复核。历史程序不提供本轮实测结果。按矩阵须换人重建 6 项、功能 33 项、视觉 21 项，逐项确认 I18、V18 和 D04，并由新交付席复核 34 项及原始证据。新根不递归认证全部旧运行。预算已满，新增 P2 仅可按契约隔离试修，硬门禁未过须停。
- 本次未验证空白主控两次从头复现、跨机恢复、故障注入、外部常驻执行器、自动创作、正式发布或调度。没有依据宣称已覆盖 tests.md 的完整真实生产验收。

# 01A 无脚本焦点补充授权与 S1 → S7 衔接独立审查

**衔接通过。** 以 2026-12-15 01:26 UTC 回读的已绑定断点为准。未发现阻断本次派工的 P0/P1 或未处置的 P2。页面本身的 I17 仍为 P1 open，所见状态为 S7 Running、页面 1/1、内容 0/3、Content Ready、Built，验证与发布均为 null。Built 指向整改前的输入页。本报告不签发 Verified 或交付通过。

## 核验方法

独立审查席 `/root/static_bridge_review` 只读核查 AGENT.md、生产契约 1.0.0、领域、提示、记录、两份 schema、控制器操作及 MBI 补充说明。阅读 scripts/course.py 的接收、恢复与分流路径和 course_engine.py、course_domain.py，核对仓外 staticplus 的 init.py、lock.py、start.py、c.py。使用 env.sh 环境、Git 只读命令和 Python 3 的 course_engine 校验函数，对磁盘原件运行 schema、引用、报告、身份、工作区及输入核对。未调用 course.py 或启动生产。

| 原始运行根 | run.json 的 SHA-256 | 实查状态 |
| --- | --- | --- |
| `/workspace/work/runs/mbi-20261214` | `e52498ea6b3da22fc8e1e0ff7cee5944541220fbf1be1b39fb69e2dd225f157b` | 24 项任务、77 条决策，S7 Blocked，3/3 |
| `/workspace/work/supplement/mbi-01A-20261215` | `950a6b1a571ce35218b0ba00d124b4e8e7bdf53e04fd86be0a1e831f3470784a` | 5 项任务、17 条决策，S7 Blocked，1/1 |
| `/workspace/work/supplement/mbi-01A-noscript-20261215` | `bcb8eceb072bb8478a8a806bbfcb08374c739217a3cc4173d82b5cf731a52e9f` | 2 项任务、4 条决策，整改已绑定，未收件 |

三份运行与各自 history 中的同摘要快照一致。逐一检查 checkpoint、authority、规则、决策证据、派工包与输入、真实身份字段与回执摘要，对所有已完成任务执行报告校验，含检查项、发现和产物的直接证据。旧两份 run.json 分别与本轮开工提交下 docs/acceptance/01A 的 blocked-20261214/run.json 和 run.json 相符。原两轮 fix 依次为 1、2、3 及 1，均已结束。未见跨轮清零或改写。

## 授权、锁和 S1

- `git ls-remote origin refs/heads/main` 与本地 origin/main、main.txt 同为 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。工程 HEAD 与交接记录同为 `7ca68cd125992300cc5c309f8ec25fc90acd0683c73af0392000901be3344daf`，回读时对该提交无差异或未跟踪变动。工作区保护检查通过。
- 授权原文文件 SHA-256 为 `34bf570590aa273c626f5fbd0105785199f5bbeb82d82a94a44ae68eab1b7505`，保留上轮全文并追加用户的一轮无脚本焦点整改与重建复验。preview.json 限 01A 预览，发布、调度均关闭。handover.json 的前后 owner 分别与前一运行新锁、本轮实际课锁相符，均为 /root。锁转移记录旧运行停止、无在途写入。lock.py 在事务锁内转移同一主控的课锁，start.py 再次持锁核对基线、前次断点及主线。
- 重连前的 /root/static_preflight 无结果。前置接口两次都使用 preflight 这一固定名称，原 dispatch 的头路径已转存。已验证 `authorization/preflight-dispatch-map.json` 两条映射的 dispatch、header、receipt、身份及导入标记。该文件已计入 24 份 authority 引用。原摘要 e8b80647… 和新摘要 b1c0a8dc… 分别解析，禁止按同名路径覆盖读取。只有 /root/static_s1_retry 进入运行记录，未重复记账。含中断席共 32 个不同回执身份。当前平台列表可核对新前置席的完成结果及整改席在执行，未列出旧中断席。
- 新 S1 报告 SHA-256 为 `8cefcb1bb2bef15e3d2b3e22078b30de75cad2b847f85df3fab4dfaf948d0e33`。授权、主线、正式入口、先修、输入、矩阵六项通过。其矩阵与断点逐项相符，构建 6 项、功能 33 项、视觉 21 项、交付 34 项。此处只确认要求已登记。

## 继承与分流

1. 三份候选清单相同。按 records.md 复算候选 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`，核对 15 个冻结 Git 原件与当前工作树，Source v1 只发生 Draft → Reviewed → Content Ready 的状态迁移。原 teaching-4f1aa78447dc 和 technical-2355743d1bd0 均通过，教学席 T-DING-01 为 P3 建议。独立 S1 重评授权变化，复用同版同候选的 S2–S5 证据，未补签内容报告。
2. 复算历史页面身份、构建提交各项输入与 HTML 摘要。上轮末页 `4ad970c0bee04e5770707638bce43d64eba0acf026699e537471459e93d9b1ca` 与本轮首个页面对象完全一致，42 项构建输入符合开工现场，HTML 摘要 `6efa08e9bb03e4ae2f906d2da39b7dbf026c2d0db5e999393546783255550bdf`。旧两席均确认 I15、I16 fixed。functional-39aa499b99db 的 I17 对应旧台账 I3，视觉席 V01 对应 I4、P3 suggestion。专项仲裁及原功能发现支持将禁脚本反向遍历时顶栏遮住讲义开关归入呈现层。
3. 已比对 authorization/preflight 下的内容运行、旧 checkpoint、两份内容报告、上一轮前置及双席报告、仲裁与原件。transition.json 对应新 checkpoint 的 parent。新台账 preflight/I17 仅为本地索引，原始发现须追溯到上轮功能席。此为一次性独立补充授权衔接，未用 CLI 重定义原运行限额。新运行不自动递归验证旧根，交付席仍需按原根核证。
4. 初次派工快照 `history/b17efb8cbe356f0dccb2eced760583e815f0d70376b58aca680c342dab220927.json` 已同时登记 fix、page 0→1/1 与 round 1。绑定命令退出 4，无报错。page-fix-f518c5758a29 绑定 /root/static_fix，trial 为 false。任务包 SHA-256 为 `a2895da227922c390893e90557af0db1be9b7e80f8f8d0ae354233c8dcdf824b`，候选及旧页面匹配，只列 I17，仓内唯一可写文件为 templates/lesson/components/build-markdown.mjs。

## 控制边界和未覆盖项

- **P3 记录建议**。保留中断映射及两次 receipt，后续离线核验按 dispatch 摘要区分前置尝试。旧派工已转存，仅核对原件和映射；平台历史、空上下文及原始用户会话不能单凭本地文件独立证明。
- writeRoots 包含主线至工程分支的既有差异。实际增量受 scope 和任务包约束，文件级校验无法自动证明仅改 CSS。收件还须检查相对开工提交的实际差异、已提交非空修改、fixes.json 与回归证据。专项测试、进度与验收材料不应混入整改席写集。c.py 在内容根因时会停止收件并另存阻断，仍须由主控记录安全断点。禁止以内容预算或绕过封装增派可写任务。
- 旧运行只读。当前已建档，恢复应从本轮断点继续，不能再跑 lock.py 或 start.py。未覆盖实际修订、新双构建、浏览器、双席复验、S8、封装与推送。仅在独立构建及完整新双审均通过、两席确认 I17 关闭后方可验证。P1 未清且本轮已满时停止。交付仍需全新 S8 审查，授权不含正式发布或调度。

审查时仓外脚本 SHA-256 如下。

| 脚本 | SHA-256 |
| --- | --- |
| init.py | `0ce327b5003b95f2763bc57c95cc0905ef95450998bcf3a6cf78cdcdf615cc07` |
| lock.py | `66f859cd9d82c4ee524c35252df8a52b8cccd4aec0239544d811cec6f2bb9b8c` |
| start.py | `7766349326801ee4f5003bb644761b027a4eb11ddfa65f9cb008d9060eec2940` |
| c.py | `92e2759e0aa588ae88614978a987ac72fb74b9fcb4acfa292e59a5649c3ad0ad` |

# 01A 追加一轮页面整改的主控交接审查

**结论**　同一主控已完成课锁转移，原 3/3 与证据保留。独立前置报告已导入，补充断点已生成，原生 CLI 已绑定新一轮整改席。原两项均按 P1 开放，任何一项未闭环都不得交付。此次审查只核对桥接、收件和恢复条件，未运行生产入口，未执行页面验收或批准 Verified。

## 核对范围与结果

以生产契约 1.0.0 的 README、domain、records、prompts、controller、mbi-cli 为准。对照 scripts/course.py、course_engine.py、course_domain.py 和仓外 plus 的 init、lock、start、c 脚本。执行了只读 Git 与 Python 文件核对，未改仓库和两份运行。

| 对象 | 只读核验 |
| --- | --- |
| 主线 | git ls-remote origin refs/heads/main 与 origin/main、授权 main.txt 一致，为 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。工程 HEAD 为 `3ef2c3f074bde6beaa1ab1cbba3af8bc84d5b818c9a68c58c91a17127feddb0c`，核对时工作树干净。 |
| 原运行 | mbi-20261214 的 run.json 与 docs/acceptance/01A/run.json 同为 `e52498ea6b3da22fc8e1e0ff7cee5944541220fbf1be1b39fb69e2dd225f157b`。核对 checkpoint、24 项任务的回执、包摘要、产物、报告中检查及发现的直接证据引用和 77 条决策的证据摘要。原状态为 S7 Blocked，页面 3/3、内容 0/3，Content Ready、Built，未验证、未发布。全部执行已结束，含失败报告。 |
| 同一候选 | 按 records 的紧凑 JSON 规则复算 `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47`。15 项逐一读取冻结提交，与当前文件比对，唯一变化为元数据的批准状态。teaching-4f1aa78447dc、technical-2355743d1bd0 绑定相同候选、不同身份，均通过。教学席 T-DING-01 为 P3 建议。新 preflight 的 verify.log 因错误要求零发现退出 1，recheck.py 改为逐条只容许有证据的 P3 suggestion，recheck.log 退出 0，两份均保留。 |
| 原页 | 复算页面 `6647f3eaeeac40bf862582b93775e924677b7f0fc3e9ca1f7d9459b907029dc3` 和 HTML `3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec`。42 项构建输入与构建提交及整改前工作树相符。原 visual-e788176edacb 的 V41、V42 对应 I15、I16，原状态分别为 P2 residual、P2 open。独立裁定记录了屏外激活和粘性顶栏遮挡，适用 D04、D08。 |
| 交接 | 新授权仅 01A 隔离预览一轮，发布、调度位均为 false。授权原件摘要 `c858a84393bf2dfff1e7b811dad1f75b39f19bdfe691846afa0852876747868f`。2026-12-15 00:14:37 UTC 的 authorization/handover.json 记录前后课锁、同一 /root、原断点、工程版本、无在途写入。实际 .git/course-locks/01A.json 与 new-owner.json 同为 `8d59a87ab62e9031eec7be5bccdb6042da4844d8e49f30709770b231553a5cc9`。 |

## 交接修订与收件路径

1. lock.py 在与 CLI 相同的 transactions.lock 下检查原课锁及原 Session，只转交课锁。start.py 在同一事务锁下要求新锁、无新 run.json、原摘要及当前主线仍一致，重新读取原 Session。两次操作间旧运行不再持有课锁。原控制人不变，未冒充 CLI 的跨主控 handoff。
2. 修订后 start.py 第 35–47 行封存原始发现报告、两席分歧、旧 checkpoint 与映射，preflight 只作本地证据索引。新运行不补签 S2–S5，依据仍为旧运行同版同候选的可核验证据。旧报告内引用仍按原运行根解析。新 CLI 不递归代验整个旧根，S8 应同时保留并核对两根及实际平台派工记录。
3. 主控只将 markdown-fragments.js 作为 page-fix 可写输入，在同一断点登记 0→1/1、轮次 1 与 fix 决策。course.py 第 470–510 行在整改期允许原页作为整改输入。第 775–816 行要求报告引用 fixes.json、两项前后与回归、非空已提交且不越界的差异。专项测试由另行授权的工程任务在整改收件后处理，避免混入本次写集。
4. 第 830–869 行规定新构建者执行双构建，主控复核再收件。新双席各自完成全矩阵与两项复验，均须按 P1 或更高等级明确 fixed。第 629–709、736–773 行保证待修 P1 在 1/1 时阻断，不能副本试修放行。仅双席全部通过后进入 Verified，独立 S8 通过才 Completed。上述为代码路径核查，不代表实际已发生。
5. writeRoots 包含主线到原工程分支的既有差异，无法单独表达追加范围。修订后 c.py 第 5–13 行限制角色，遇开放 content 问题或内容根因构建诊断时在收件前退出，禁止产生新内容写权。该分支仅写 plus/out-of-scope-block.json，原生 run.json 可能仍显示 Running。如触发，应保留报告，主控持锁补记 Blocked 及证据，不绕过检查。主控须对照实际平台返回值登记身份，并跨两次运行检查唯一性。仅凭回执字符串无法证明空上下文。

## 实际建档回读

补充 run.json 在本次回读时对应 history/8a07b4945e0d1db67d5722ab0abaa7fc575500a7fda0e5523871edf5ca66699b.json。以 Draft 2020-12 校验通过，checkpoint、22 份 authority 引用、决策证据、回执和任务包摘要相符。preflight 已完成。page-fix-afedf75a70bb 绑定 /root/focus_page_fix，S7 Running、page 1/1、content 0/3、trial=false，唯一可写文件符合授权。I15、I16 映射与原件一致。主控留存的 00:15:55 UTC bind 日志退出 4，00:16:18 status 日志退出 0，均无错误。原 run.json 摘要未变。此时未收取整改结果。

## 恢复边界

交接已存在时勿再转锁。尚无补充 run.json 时核实新锁、原件、临时包及无实际派工，确认 preflight 完成后才执行一次桥接。已有断点只恢复 mbi-01A-20261215，使用同一工具环境，不重跑 start.py。不得以 Python 优化模式关闭脚本断言。原工程现场因整改而变化时，旧页的有效性须回到原基点只读核查。原运行不再写入，不清零、不增加第 4 轮。

审查所见脚本 SHA-256 如下。

- lock.py　`5f6683564127954347324ce4d7c65b4101d6a37c79dc31df58bc980a2801996a`
- start.py　`52e0eb3372ab83fb03bb06d0338e0bead9da2f82a564bb580c0f579d89ea92c7`
- c.py　`0f40faf0b134691aff0a1c1db90dcf393f237579d07906e72d968259c58fae0b`

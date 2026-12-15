# Markdown 内容进度

新一轮首课为 **W01 · 01A**。正式发布 **0/96**，以 [index.html](../index.html) 的 `published-lessons` 和实际正式文件为准。

| 课号 | 内容状态与依据 | 构建与页面验收 | 工程实验 | 正式发布 |
|---|---|---|---|---|
| 01A | [超时以后，订单到底成功了吗？](01A/content.md) · [Content Ready](01A/lesson-source.json) · [内容复审记录](01A/review.md) | Built · [T12 通过，Verified](../docs/acceptance/01A/README.md) | L1 教学推演，L2 未取得，L3 未执行 | 未发布 |

01A 已按 LDS 0.2.0 重绘系统图与 504 事务对照，重新冻结内容并通过教学、技术双审。两次独立输出字节一致，功能与视觉双审复验了 I15、I16、I17、I18、V18 和页尾 RUN 焦点。S8 已完成，仅交付预览。

[独立离线预览](../docs/acceptance/01A/01A.html) · [实测数据、截图和报告](../docs/acceptance/01A/README.md) · [LDS 0.1.0 验收与历史阻断](../docs/acceptance/01A/verified-lds010/README.md)

## 如何更新

- 从 [AGENT.md](../AGENT.md) 启动或恢复。以[单课生产契约](../docs/production/README.md)决定状态，按[记录契约](../docs/production/records.md)回读对应候选和产物的证据。本表只汇总结果，不能作为授权、断点或审查凭证。
- 仅在有写入权限时同步本表、候选的 `lesson-source.json` 内容状态和 `review.md` 证据索引。区分当前有效结论与历史结果。内容交付注明 S6/S7 未执行，预览不进正式目录。L1/L2/L3 按实际来源和完成情况列出。课程制作不更新个人学习记录。
- [Markdown 渲染契约](../docs/markdown-render-contract.md)规定作者输入和预览边界。无需安装 Learning Toolkit、读取 Profile 或运行其 Validator。当前 CI 不承担独立审查、自动批准或发布。

## 历史复现入口

[归档清单](../archive/2026-12-14/ARCHIVE.md) 逐项登记旧课件、发布状态、依赖、原路径和固定 Git 引用。旧 4/96、02B Content Ready（未发布）正文、blocked/pass 审查、Toolkit Profile 与原锁均在 `archive/2026-12-14/` 下按原相对路径保存；复跑历史命令时先进入该目录。

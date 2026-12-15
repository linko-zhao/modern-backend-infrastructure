# Markdown 内容进度

新一轮首课为 **W01 · 01A**。正式发布 **0/96**，以 [index.html](../index.html) 的 `published-lessons` 和实际正式文件为准。

| 课号 | 内容状态与依据 | 构建与页面验收 | 工程实验 | 正式发布 |
|---|---|---|---|---|
| 01A | [超时以后，订单到底成功了吗？](01A/content.md) · [Content Ready](01A/lesson-source.json) · [原复核记录](01A/review.md) | Built · [T12 未通过，S7 Blocked](../docs/acceptance/01A/README.md) | L1 教学推演，L2 未取得，L3 未执行 | 未发布 |

01A 保留同一 Content Ready 候选。两次单独授权的整改分别解决了启用脚本时的 I15、I16 和禁用脚本时的 I17。启用脚本时页尾 RUN 的焦点框下缘仍被裁切，D04 与 T12 未通过。[当前验收](../docs/acceptance/01A/README.md)、[上次无脚本阻断](../docs/acceptance/01A/blocked-20261215/run.json)和[首次 S7 阻断](../docs/acceptance/01A/blocked-20261215/blocked-20261214/run.json)分开保存。

## 如何更新

- 从 [AGENT.md](../AGENT.md) 启动或恢复。以[单课生产契约](../docs/production/README.md)决定状态，按[记录契约](../docs/production/records.md)回读对应候选和产物的证据。本表只汇总结果，不能作为授权、断点或审查凭证。
- 仅在有写入权限时同步本表、候选的 `lesson-source.json` 内容状态和 `review.md` 证据索引。区分当前有效结论与历史结果。内容交付注明 S6/S7 未执行，预览不进正式目录。L1/L2/L3 按实际来源和完成情况列出。课程制作不更新个人学习记录。
- [Markdown 渲染契约](../docs/markdown-render-contract.md)规定作者输入和预览边界。无需安装 Learning Toolkit、读取 Profile 或运行其 Validator。当前 CI 不承担独立审查、自动批准或发布。

## 历史复现入口

[归档清单](../archive/2026-12-14/ARCHIVE.md) 逐项登记旧课件、发布状态、依赖、原路径和固定 Git 引用。旧 4/96、02B Content Ready（未发布）正文、blocked/pass 审查、Toolkit Profile 与原锁均在 `archive/2026-12-14/` 下按原相对路径保存；复跑历史命令时先进入该目录。

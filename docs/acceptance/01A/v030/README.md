# 01A · LDS 0.3.0 离线预览

[MBI-01A-LDS-0.3.0.html](MBI-01A-LDS-0.3.0.html) · [运行记录](run.json) · [独立报告](reports/) · [校验清单](SHA256SUMS)

仅交付预览。候选、工程事实与正式发布状态保持不变。沿用既有运行标识和 S1–S5 证据，重新执行 S6 双构建、S7 功能与视觉双审、S8 独立审查。当前版本以构建提交、页面摘要和 vendor lock 为准。

| 项目 | 标识 |
|---|---|
| 构建提交 | `80f12546cc0fc09f0cad050cbf69e5bf1823ae231c7cec0f2c4432417ff10022` |
| candidateId | `cd04ba7fd890701aea4078e95a4c8c6c98b6c2067c9335e6371839b8262dace4` |
| pageId | `e5aab8c389e4da12ad07a02c0a75c9726cb6e59fbb2a14a19455d720b1676b44` |
| HTML SHA-256 | `4d9b9b8cb7d4b4f67ca78bf3f952231ab60b69282bef2bfecff39670ec60a9b8` |
| 页面整改 | 3 / 3 |

## 升级范围

初始分支 `codex/course-production-s4-s8` 的提交为 `7c964b6c4b62c674615ae7672af2ced13011b3def31f206f5120a64694cf9c81`，工作区干净。旧版 0.2.0 ZIP、0.3.0 正式发行清单与新包均通过[官方校验](mbi-vendor)。两版 ZIP 的 SHA-256 分别见 [起点](mbi-start) 和 [发行清单](learning-design-system-0.3.0.zip.sha256)。[内嵌核对](mbi-verify) 按原始资源内容逐项计数，并与旧页面比对附件数据和锚点。

```text
M	design.md
M	docs/markdown-render-contract.md
M	scripts/course_domain.py
M	scripts/smoke-markdown.mjs
M	scripts/test-markdown.mjs
M	scripts/verify-design-tokens.cjs
M	templates/lesson/components/build-markdown.mjs
M	templates/lesson/components/markdown-domain.mjs
M	templates/lesson/components/markdown.mjs
M	templates/lesson/scripts/markdown-workbench.js
R093	vendor/lds/learning-design-system-0.2.0.zip	vendor/lds/learning-design-system-0.3.0.zip
M	vendor/lds/vendor-lock.json
```

## 额外回归

[本地生产契约模拟](mbi-unit) 与 [规范检查](mbi-contract) 均已运行。模拟中 25 个子项由仓库标为 SKIP，涉及发布、独立上下文、排队、仲裁及预算结果等本地接口无法独立观察的条件。实际构建与页面双审见独立报告。

## 视觉对照

| 旧版实验 | 本次实验 | 步进之后 |
|---|---|---|
| ![升级前](screenshots/before/1440-lab.png) | ![升级后](screenshots/after/1440-lab.png) | ![步进](screenshots/after/1440-active.png) |


同一浏览器离线采集。参考页为正式 ZIP 内的 infrastructure.html。六个视口的计算样式与溢出量见各目录 metrics.json。

| 区域 | 旧版 | 本次 | LDS 参考 |
|---|---|---|---|
| 1440 · 首屏 | [查看](screenshots/before/1440-top.png) | [查看](screenshots/after/1440-top.png) | [查看](screenshots/lds/1440-top.png) |
| 1440 · 阅读 | [查看](screenshots/before/1440-reading.png) | [查看](screenshots/after/1440-reading.png) | [查看](screenshots/lds/1440-reading.png) |
| 1440 · 图表 | [查看](screenshots/before/1440-figure.png) | [查看](screenshots/after/1440-figure.png) | [查看](screenshots/lds/1440-figure.png) |
| 1440 · 实验 | [查看](screenshots/before/1440-lab.png) | [查看](screenshots/after/1440-lab.png) | [查看](screenshots/lds/1440-lab.png) |
| 390 · 首屏 | [查看](screenshots/before/390-top.png) | [查看](screenshots/after/390-top.png) | [查看](screenshots/lds/390-top.png) |
| 390 · 阅读 | [查看](screenshots/before/390-reading.png) | [查看](screenshots/after/390-reading.png) | [查看](screenshots/lds/390-reading.png) |
| 390 · 图表 | [查看](screenshots/before/390-figure.png) | [查看](screenshots/after/390-figure.png) | [查看](screenshots/lds/390-figure.png) |
| 390 · 实验 | [查看](screenshots/before/390-lab.png) | [查看](screenshots/after/390-lab.png) | [查看](screenshots/lds/390-lab.png) |
| 320 · 首屏 | [查看](screenshots/before/320-top.png) | [查看](screenshots/after/320-top.png) | [查看](screenshots/lds/320-top.png) |
| 320 · 阅读 | [查看](screenshots/before/320-reading.png) | [查看](screenshots/after/320-reading.png) | [查看](screenshots/lds/320-reading.png) |
| 320 · 图表 | [查看](screenshots/before/320-figure.png) | [查看](screenshots/after/320-figure.png) | [查看](screenshots/lds/320-figure.png) |
| 320 · 实验 | [查看](screenshots/before/320-lab.png) | [查看](screenshots/after/320-lab.png) | [查看](screenshots/lds/320-lab.png) |

工作台步进后可查看 [桌面](screenshots/after/1440-active.png)、[手机](screenshots/after/390-active.png) 与 [窄屏](screenshots/after/320-active.png)。

## 领域差异

01A 使用现有 objectives 和章节元数据，不从强调文字推断关键结论。五组订单轨迹按原始节点和边展示，有显式指标与诊断时一并显示。部分轨迹比参考示例长，画布按场景预留空间。预测缺少标准答案映射，仅在终态回显供读者对照，不自动判分。保留讲义入口、宽图局部滚动、展开的文字说明和子标题到父目录的映射。实验仍限 L1 合成推演。

S6 首次遇到目录跨断点失焦，修复后再遇到脚本对新版套用旧色板。第二轮页面整改的默认范围仅含模板，主控在该席尚未绑定前取消空派工，用仓库 Session.dispatch 按本次明确的测试升级授权重新派给独立席，仅允许更新 scripts/verify-design-tokens.cjs。见 [调度原件](controller/dispatch-token-check.py) 与 run.json 决策。保留全部历史、失败证据和预算，未改仓库控制器。V2 的 25 个文档颜色保持原样，LDS 的 25 个基础角色中 4 个改值，另核查强调色等角色。

样式采样可见普通正文段后距 16px，参考的机制说明为 20px，分别继承 LDS 正文和机制组件。768px 宽时实验面板与正文同轴同宽 696px，参考页的流式工作台宽 704px。共用标题、正文、图头、面板和操作按钮的字号、行高、字重、配色与边框对照见计算样式记录。首课没有复选框，使用正式 showcase/index.html 验证共享复选框与单选框首行对齐。

独立视觉审查记录了双列选择框错位，第三轮将预测问题全文移到两列之前，短标签与预测问题保持无障碍关联。另在实际重建前加固断点测试，先等待目录链接可见、确认其已经取得焦点再切换宽度，避免在目录尚未打开时开始检查。

第 3 轮整改后首份构建报告的 artifacts 遗漏 build.json，未获收件。新构建席重新执行双构建并完整登记两个 HTML 与构建日志，4 份预览数据摘要相同。原报告与重派记录均保留。

功能席实测了浏览器原生 200% 缩放。无头浏览器最小化未触发真实隐藏，后台暂停仅以模拟可见性事件核验。


## 复核

在本目录执行 `sha256sum -c SHA256SUMS`。先在空的仓外目录恢复上次 [01A 记录](../README.md) 中的两份 evidence ZIP，再在同一仓外目录解开本目录的 evidence 分卷，使用本轮 run.json。各卷保存相对运行根的新增文件和最新运行记录，原验收目录不变。恢复后可逐文件比对。CLI 的 report 还会比较命令行中的绝对路径和构建环境，须复现原仓库路径、运行根 /workspace/work/runs 及 build.json 所载环境。异址解压仅用于内容核验。

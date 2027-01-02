# AI 仓库协作说明

本仓库维护中文 Modern Backend Infrastructure Engineering 课程，面向有 Go / C++ 生产经验的工程师。使用同一套 Go 订单系统，通过设计推导、内部机制、证据诊断与工程取舍理解基础设施。先读用户明确指定的任务及当前版本，再按下表打开相关文档；历史课件与验收记录只作固定基线参考。

## 启动或恢复一课

在本仓全新 Codex 会话使用这一句（可附课号、授权、目标或运行标识）：

> 请担任主控，按 docs/production/README.md 和 prompts.md 使用 V3 与固定 Toolkit 生产或恢复授权的一课。核查先修、独立双审内容、实际验收离线页面和实验，交付 HTML 和完整原件包。不得公开发布或修改学习进度。

主控先读[单课生产契约](docs/production/README.md)，再读[领域门禁](docs/production/domain.md)、[角色提示词](docs/production/prompts.md)、[记录契约](docs/production/records.md)及其两份 schema。先从磁盘核实授权、基线和断点，再按主控提示词派工。首次执行、恢复和获准的自动调用共用同一套规则。预授权内无需逐课人工确认，真实读者反馈可选，AI 不得代签。不能创建独立上下文时按契约阻断。

默认目标为 V3 个人学习交付（Toolkit 增强单文件及原件包），仅显式要求时交内容。下文旧课序、Source v1 和模板构建仅供历史回读和授权回退。主控指令不授予写入、实机、推送、发布或调度权限。已有候选的编排见[主控执行手册](docs/production/controller.md)，独立派工依赖 Codex。规范维护或只读研究按授权范围执行，不自动启动一课。

## 一、规范职责与仓库入口

| 路径 | 用途及权威范围 |
|---|---|
| [README.md](README.md)、[index.html](index.html) | 当前学习者入口及实际发布目录；新一轮从 **0/96、W01 · 01A** 起步 |
| [01A 冻结入口](docs/acceptance/01A/README.md) | 当前首课的内容 1.0.0、LDS 0.3.0 离线预览、S8 证据和恢复 |
| [archive/README.md](archive/README.md)、[归档清单](archive/2026-12-14/ARCHIVE.md) | 旧课、样板、Markdown、批准/验收记录、旧发布索引、原路径映射、固定引用和复跑方式 |
| [curriculum-spec.md](curriculum-spec.md) | 课程目标、32 周及 A/B/C 节奏、统一业务架构、数据契约、长期实验环境 |
| [curriculum-roadmap.md](curriculum-roadmap.md)、[knowledge-map.md](knowledge-map.md) | 周主题、重点组件、实验与回访；K 编号、依赖和知识迁移 |
| [lesson-spec.md](lesson-spec.md) | **唯一单课教学契约**：目标、机制理解、内容结构、实现解剖、证据、理解验收（T01–T14） |
| [design.md](design.md) | 当前页面视觉、布局、控件/图形表现、交互可访问性规范；不自行规定教学深度、阅读字数与课型 |
| [docs/markdown-render-contract.md](docs/markdown-render-contract.md) | Markdown 的语法、附件、组件绑定及 LDS 预览契约；不替代教学或专业证据验收 |
| [research-sources.md](research-sources.md) | 版本基线、一手资料索引与证据核查方式；实际落地仍需核实具体 tag/commit、配置与运行结果 |
| [归档第一周设计](archive/2026-12-14/week-01-design.md) | V1 首周参考及实验判据；新 01A 可回查，但不照搬旧组织或状态 |
| [templates/lesson/README.md](templates/lesson/README.md) | 公共模板、组件/模型接口、输入与构建/校验、浏览器 smoke |
| `templates/lesson/`、`scripts/` | 构建期组件及校验工具；Markdown 取固定 LDS 资源，V2 合成回归取 design.md tokens |
| `samples/v2/template-demo/` | 原位保留的合成 builder 回归夹具，不计入当前发布；归档另存固定基线副本，不是新课内容 |
| `archive/2026-12-14/samples/v2/week-02/` | 已归档 02A V2/V2.1 样板及源；验收记录在同快照 `docs/v2/` |
| [content/STATUS.md](content/STATUS.md)、`content/<课号>/` | 当前轮 Markdown 源、内容进度与验收记录；正式发布只由根 `index.html` 记录 |
| `archive/2026-12-14/learning.yaml`、`archive/2026-12-14/toolkit/` | #18 历史 Profile 与固定锁，只用于原验收回读和未来复评；当前编写与 CI 不读取 |
| `lessons/week-NN/` | 当前轮正式独立 HTML；一文件对应一课。基线中的旧 URL 跳转页不是正式课件，也不计入 manifest |
| `labs/week-NN/` | 实验复现配置、Go 辅助代码、验证步骤及可公开证据；`labs/week-01/` 继续作为当前统一订单实验原件 |

周号 W01–W32、课号 01A–32C、知识节点 K01 等沿用现有编号，课号目录用大写后缀，课件文件名用小写 ASCII。新目录/文件只随实际产物增加；不提前宣称新课、LDS 构建产物、实验或证据已经存在。

课程总规格的长期业务契约和路线不由单课实现改写。**内容与学习行为由 lesson-spec.md 决定，视觉实现由 design.md 决定，S1–S8、独立审查、整改、自动决策及恢复只由[单课生产契约](docs/production/README.md)定义。** 复用固定 token、阅读布局和 D01–D10 检查；历史 V1/V2/V2.1 成品和验收记录不得当作当前发布状态。

## 二、当前轮与归档边界

- 开工基线 `8f80311c82e3cf4c59e9814627e628f0f79460e8b06f87f9084fc2d59981d615` 已完整保存到 `archive/2026-12-14/`。旧路径在该目录下保持原名；`baseline-sha256.txt` 用于核对快照，历史内容不回写。
- 当前 `published-lessons` 为空，首课是 W01 01A。旧 4/96 和 02B Content Ready 只描述归档状态；当前 Markdown、预览和正式发布分别计数。
- 旧 01A–01C、02A、02A V2/V2.1、template-demo、02B Markdown、Toolkit 接入记录及 `docs/v2/` 验收原件均可从归档单独访问。当前根目录的五个旧课件 URL 仅保留带无 JS 回退的兼容跳转；新课占用原路径时以归档永久地址为准。
- 当前公共 builder、模板、订单实验、课程路线、A/B/C、知识地图及 L1/L2/L3 证据口径继续使用。归档中的同名资源保存基线版本，不代替当前资源。
- 「基础设施每日课程」保持暂停。课程生产不恢复、修改或触发调度。实机实验、正式发布和调度分别核权，现行 Markdown 构建器仅支持预览。

## 三、按任务选择入口

| 任务 | 阅读和核对顺序 |
|---|---|
| 调整专题/课序 | 课程总规格 → 对应路线条目 → 知识地图；校对依赖和后续回访 |
| 编写/设计一课 | 上述生产入口及授权 → 本课路线、前后 K 节点与系统契约 → lesson-spec → 对应 research-sources 与固定版本一手资料 → design；旧课参考另读归档及回归清单 |
| 源码研究/版本比较 | 本课工程问题与必要机制 → research-sources → 对应官方记录/实际 tag/commit、实现分支与测试 → 结论、条件及反例，回填证据映射 |
| 设计或验证实验 | 当周路线、系统契约/业务不变量 → labs 实际已有能力 → lesson-spec §8 → 证据与复现/复位方案 |
| 修改 HTML 样式或组件 | lesson-spec 教学语义 → design 视觉/交互规范 → 当前模板或目标课件；归档样板只作回归夹具 |
| 回查旧课或历史验收 | 归档清单 → 同相对路径的原始文件/固定 Git 引用 → 当时验收记录；不把历史状态写成当前状态 |

## 四、专业要求与交付

[MBI 领域规则](docs/production/domain.md)给出选课依据、Source v1 状态映射、各席 T01–T14 与 D01–D10 责任、证据和逐阶段命令。当前源及历史复核见[内容进度](content/STATUS.md)。按本次目标交付，勿用历史结果、合成夹具或 CI 代替真实候选验收。

### 内容与证据红线

- 不以大段源码、结构体字段表、术语堆叠、截图、静态指标卡或操作引导替代理由；先解释对象/结构、方法、所有权、分支和正常/异常，完整原文及定位详情默认折叠。
- 不编造上游版本、符号、调用边、测试或性能；保留发布 tag/确认的 commit、版本及适用配置。实际执行测试与只阅读测试分开。每份实测数据保留真实来源及元数据，判据匹配不等于来源已验证；无环境则记录待复现、已有可信 L2 或证据缺失，模型仅标 L1。
- 实验只使用授权的隔离环境和合成业务数据。遵循总规格业务标识、事务/确认/副作用与观测契约；未经授权不改持久数据和实验拓扑。采样、量纲、分母、失败/缺失值及复位要能复核。
- 本课讲义是并列的完整阅读路径、默认收起、有独立入口；其内容、模型假设、源码及实际证据与正文一致。不得按老式固定字数、卡片数、时间预算删减必要解释。
- 复用统一订单系统定位图与 K 依赖、相邻组件真实因果关联，保证 A/B/C 形成整周闭环而不反复讲同一套术语。图/步骤、题目/答案有明确用途，预测和复习答案未揭晓前隐藏。

### 公共资源与交付命令

- Markdown 预览：`node scripts/build-lesson.mjs --source <content.md> --output <授权预览.html>`；[契约](docs/markdown-render-contract.md#构建与校验)列出固定依赖、检查及预览边界。V2 `lesson.json` 入口保留用于合成回归。
- 当前静态/模板检查：`python3 scripts/validate-lesson.py <生成的HTML>`、`node scripts/test-template.mjs`、`node scripts/verify-design-tokens.cjs`。模板回归使用当前 demo 合成夹具，归档保存固定副本。
- 当前发布目录：`python3 -B scripts/test-release-index.py`；真实 Chromium 目录、归档下载和旧 URL 检查：`node scripts/smoke-v2-release.mjs`。模板 smoke：`node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo`。
- 历史模型、02A、证据和发布回归：先 `cd archive/2026-12-14`，再按 [归档清单](archive/2026-12-14/ARCHIVE.md) 的命令执行。历史通过不代表当前课已发布。
- 浏览器依赖安装见[模板说明](templates/lesson/README.md)。实际浏览器不可由静态检查替代；未执行的项目逐项列明。

## 五、正式入口与历史地址

正式发布须遵循[生产契约](docs/production/README.md)及[领域发布检查](docs/production/domain.md)。正式 HTML 和根索引同一事务提交并回读，保留 `course-catalog` 和归档永久地址。正式路径内的旧兼容跳转不计数。内容与预览任务不得修改正式入口或索引。

## 六、提交前速查

1. 确认当前轮、任务范围、最新基线和授权；检查 git diff 只包含允许文件，归档基线文件未被改写。
2. 按 [lesson-spec §11 T01–T14](lesson-spec.md#11-交付验收清单) 写明每项实际结果与出处。规范或归档任务只核对规定内容和一致性，不虚构 HTML、浏览器或实验验收。
3. 课件任务逐一核对核心正文、两种阅读方式、真实来源、模拟/实测分离、实验/反证、自测及回归。页面任务另按 [design.md](design.md) 逐项核查适用 D01–D10 的视觉/交互要求，运行 `node scripts/verify-design-tokens.cjs` 核对规范色值与对比度，实际页面验收不可由该脚本代替。
4. 文档引用真实、当前 manifest 与实际当前轮课件一致、归档/预览不计入正式进度。附交付路径、实际验证、局限和下一阶段依赖。

# CD-11 · MBI 课程设计最终验收与交接

2026-12-31 UTC · [总跟踪 #41](https://github.com/linko-zhao/modern-backend-infrastructure/issues/41) · [交接 #53](https://github.com/linko-zhao/modern-backend-infrastructure/issues/53) · [Draft PR #57](https://github.com/linko-zhao/modern-backend-infrastructure/pull/57)

**正式课程规格候选就绪，等待人工确认。** 当前可审阅五份教学差异。生产仍按原订单课程执行，未切换规格、选课或发布契约。本页由 e1_handoff 编写，核验止于下列 CD-10 提交。CD-11 只新增本页，独立审查、验收与最终版本由 PR 和 #53 另记。十项已关闭，两项候选及总跟踪保持开放。

| 证据节点 | 固定提交 |
|---|---|
| M1 合入 | [`dfa8129646f314ed19f33438e59032cf4f62a6f87cca58d56d5cb76c53d0aee7`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/dfa8129646f314ed19f33438e59032cf4f62a6f87cca58d56d5cb76c53d0aee7) |
| CD-09 最终受验头 | [`a882a5624b661c621b41b487f9b4f2cb939103e0448685c1c49529fa868d0959`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/a882a5624b661c621b41b487f9b4f2cb939103e0448685c1c49529fa868d0959) |
| 本轮 main 基线 | [`553bffe9865789008f0ae7fdf539e558a72acda116a536850ec612bb5fd8022c`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/553bffe9865789008f0ae7fdf539e558a72acda116a536850ec612bb5fd8022c) |
| CD-10 独立验收对象 | [`824b5df5bbfa1c584b590e88998585d79c125887a91e7a3e5d9b865aa3ca5927`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/824b5df5bbfa1c584b590e88998585d79c125887a91e7a3e5d9b865aa3ca5927) |

## 一、课程设计完整，零选修可以达到毕业要求

下表以各 Issue 的独立验收记录定位交付。CD-00–09 的文件列合计 11 份，逐次版本和整改见 [PR #56](https://github.com/linko-zhao/modern-backend-infrastructure/pull/56)。按 [21 项决策逐条索引](review.md#二21-项决策怎样查回)从 CUR-D 查原定义，再由单元表、知识反查表回到阶段和证据。表中列主要责任，交叉要求同时适用。

| 任务及记录 | 定义与验收落点 | CUR-D |
|---|---|---|
| [CD-00 #42](https://github.com/linko-zhao/modern-backend-infrastructure/issues/42) | [原规格审计](baseline-audit.md)保留订单、旧课号、现行保护和切换差异 | 14、21 |
| [CD-01 #43](https://github.com/linko-zhao/modern-backend-infrastructure/issues/43) | [课程定位](course-positioning.md)按 Go、并发、数据库、网络四项自测入门，按 G1–G6 逐项毕业 | 01、02、04、06、13 |
| [CD-02 #44](https://github.com/linko-zhao/modern-backend-infrastructure/issues/44) | [交易模型](domain-model.md)用可回放数据、模拟对手与资金，逐笔核限价现货冻结、成交、双重记账、撤余和恢复 | 02、07、08、16 |
| [CD-03 #45](https://github.com/linko-zhao/modern-backend-infrastructure/issues/45) | [目标架构](trading-system.md)和[工程路线](engineering-roadmap.md)在 MBI 内以 Go 演进，升级交旧方案失效证据、两案成本与回退，产品化后再评估拆仓 | 05、06、12、13、15、17 |
| [CD-04 #46](https://github.com/linko-zhao/modern-backend-infrastructure/issues/46) | [单元表](weekly-mapping.md)第四节按 W01–W32 分别查 A/B/C、回访与选修去向。按 T01–40 题内表序及阶段断点学习 | 03、09、17、18 |
| [CD-05 #47](https://github.com/linko-zhao/modern-backend-infrastructure/issues/47) | [知识索引](knowledge-mapping.md)第二至七节按节点查首教、应用、独考及反例，按专题反查前置、工程与研究来源 | 04、18、20 |
| [CD-06 #48](https://github.com/linko-zhao/modern-backend-infrastructure/issues/48) | [容量与考核](assessment.md)分开课堂和独立实践。分段取证、恢复与重验，先独写 Go 和诊断，再对照参考 | 09、13、18、19 |
| [CD-07 #49](https://github.com/linko-zhao/modern-backend-infrastructure/issues/49) | [首课迁移](migration.md)仅 T01 保留原三课号，按首次尝试终态和独立主读判断能否重发 | 10、14、21 |
| [CD-08 #50](https://github.com/linko-zhao/modern-backend-infrastructure/issues/50) | [高级扩展](advanced-track.md)将完整撮合、行情回放、策略模拟、产品接口独立选学，无固定周期，不依赖 MAR、Velora、LLM 或真实券商 | 06、07、11、12、15 |
| [CD-09 #51](https://github.com/linko-zhao/modern-backend-infrastructure/issues/51) | [全路线复核](review.md)核前九项、决策与四条故障链，含六项整改和负担复算 | 01–21 |
| [CD-10 #52](https://github.com/linko-zhao/modern-backend-infrastructure/issues/52) | 下节五份正式规格候选承接全部定义，独审独验通过 | 01–21 |

**移除选修后怎样验。** 424 行扣除两个并入占位、进阶 32 方向 54 单元和高级专项 49 方向 98 单元，留下 270 个基础题内单元（77 A、34 B、5 C、154 P）。ADV1–4 另列，未拆课。四项自测通过后，从 E0 原件走到 E1 演练、E2 业务受理、E3 读写分离、E4 模拟结算、E5 交权、E6 容量、E7 升级恢复、E8 综合故障。每段均需基础展开、触发项和退出证据。选修从局部已验断点取隔离副本，退出后回原基础复验，不带回选修状态或工具。

- K01–K22、Y1–9、J1–9 共 40 项，直接入边分别 50、25、39 条，114 条无环。前置首教早于依赖者，首教和应用均在基础。Y10–13、J10–13 随扩展进入。按[研究取证](../../research-sources.md#v3-research)逐线查 Redis/Valkey、MySQL/InnoDB、Kafka、etcd、Envoy、Kubernetes 的源码分支、测试、预测与 L3 单变量反证，另查 Go Runtime。
- 对照[十项断言](domain-model.md#四逐项验证与恢复判据)，INV-01–04 核委托、成交、借贷及可用额，05–08 核成交上限、终态、撤单与持仓重建，09–10 核拒旧和恢复对账。缺任何一项不能毕业。G1–G6 分别要求实现追踪、确认边界、双路容量、故障与恢复、真实跨版本对照、设计迁移。需留独立实现、失败与重验原件、快照、短 ADR、可跑诊断及脱稿答辩。
- A/C 各 30–45、B 40–60、独立实践 45–60 分钟。超量拆分。基础默认试排 34,780＋17,005＋入门 440＝52,225 分（870 小时 25 分），同批任务典型主动估算 43,857 分（730 小时 57 分）。阅读、源码研究、编码、实验、独考分别计，另报实际补做、重验和无人值守等待。两种估算不相加，均无总时限。单元数不规定生产课件数。

**限制与下一步。** 设计闭环尚未经试学或交易工程实证。获授权后按复核第七节从纯基础前驱抽验 T08、T17、T32、T35、T40，保留实际用时、失败、拆分与复位记录，再判断容量和可达性。

## 二、正式规格候选通过独立验收

| 准入条件 | 证据与核验日期（UTC） |
|---|---|
| CD-09 完整通过 | 2026-12-30，rx_semantics 审上游 `3eece9570d08`，至受验头仅改 review.md，rx_final、ax_final 对含复核页的终版分别通过。与 main 同树。12-31 #51 的 b_review、b_accept 复核通过 |
| M1 七项通过 | 2026-12-29 [#32 人工验收](https://github.com/linko-zhao/modern-backend-infrastructure/issues/32#issuecomment-8180012095)与 [#33 人工验收](https://github.com/linko-zhao/modern-backend-infrastructure/issues/33#issuecomment-8181464062)对应 [PR #54](https://github.com/linko-zhao/modern-backend-infrastructure/pull/54)、[PR #55](https://github.com/linko-zhao/modern-backend-infrastructure/pull/55)。12-31 [#26 总验收](https://github.com/linko-zhao/modern-backend-infrastructure/issues/26#issuecomment-8239289483)仅覆盖隔离样本 |
| 保护基线确认 | 2026-12-31 a1_gate、a2_scope 核实 M1 至 main 仅增加上表 11 份设计，660 件旧对象未变。五文件均在[保护范围](../production/toolkit/domain-boundaries.md)内 |
| 独立授权 | 2026-12-31 用户在本次 Codex 会话明确授权独立分支、下列五文件、通过后新增本页、一个 Draft 与三项进度更新。范围已记入 PR #57 |

[main 至 CD-10 完整差异](https://github.com/linko-zhao/modern-backend-infrastructure/compare/553bffe9865789008f0ae7fdf539e558a72acda116a536850ec612bb5fd8022c...824b5df5bbfa1c584b590e88998585d79c125887a91e7a3e5d9b865aa3ca5927)共改五件，另外 666 件路径、模式和对象一致。CD-11 编写时工作区仅新增本页，累计五改一增。内容与进度、01A 冻结目录、订单实验与拓扑、归档、发布及预览、生产规则、脚本、模板、依赖锁、CI 和 Toolkit 均在差异外。最终提交须再次核对六个路径及五文件对象。下表为相对 main 的新增和删除行数。

| 文件与实施席 | 行数 | 候选用途与兼容边界 |
|---|---|---|
| [README](../../README.md) · b1_spec | +14 / −4 | 分开自学、冻结预览、发布与归档入口，保留旧样板链接 |
| [总规格](../../curriculum-spec.md#v3-spec) · b1_spec | +47 / −1 | 区分现行订单实验与模拟交易，给出投入和毕业判据，原引用窗口不动 |
| [路线](../../curriculum-roadmap.md#v3-route) · b2_route | +53 / −2 | 以阶段和单元引导学习，保留 W 表，旧 04B 可追至 T20、T31 |
| [知识地图](../../knowledge-map.md#v3-knowledge) · b3_map | +34 / −1 | 补首教和独立证据导航，旧 K 表及依赖逐行保留 |
| [研究来源](../../research-sources.md#v3-research) · b3_map | +28 / −1 | 核固定版本、分支、测试、反例和本人实测，保留旧来源编号 |

[PR #57 的独立记录](https://github.com/linko-zhao/modern-backend-infrastructure/pull/57)中，c1_content、c2_evidence、c3_protection 分别核内容、负担与生产保护。d1_curriculum、d2_compat 独立验算课程和兼容回退。五席均通过，静态核对含 106 处本地链接、38 处片段。未做浏览器、生产或发布实测。候选仍待人工确认，若五文件变动须退回 CD-10 重验，再更新本页。

## 三、当前候选无阻塞，未来启用存在生产契约冲突

| 现行依据与影响 | 未来责任与解除条件 |
|---|---|
| [协作入口](../../AGENT.md)、[单课契约](../../lesson-spec.md)、[领域规则](../production/domain.md)要求订单系统和按周交接。V3 的演练、业务账套及模拟结算不能直接代入旧实验 | 课程与领域维护者先定义课型、交易证据和阶段退出怎样对应 T/D、L1/L2/L3，再验正反例与回退 |
| [目录](../../index.html)和[脚本](../../scripts/course_domain.py)第 15、120–185、231–236 行仍取 32 周、96 课和唯一 K 行，Source v1 限定知识编号。当前周题与目录相符、22 个 K 一致，Y/J 和选修断点未进入机器协议 | 生产维护者另订编号、先修、跳过与返回、状态及发布计数映射。复验旧目录、新旧课前置、缺证拒绝与恢复 |
| [SYS 来源](../../content/01A/sources.json)指向[固定原件](https://github.com/linko-zhao/modern-backend-infrastructure/blob/d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77/curriculum-spec.md#L34-L62)。第 34–62 行三版字节相同，但总规全文改变。course_domain.py 第 188–208、252–257 行在原对象缺席时要求整文摘要，来源文件还进入冻结集 | 生产维护者保留完整原对象。按[控制器](../../scripts/course.py)第 265–275、485–497 行，旧运行只能回原冻结检出恢复。新基线须重新核 S1/S2、S3 冻结与双审、后续构建及实物验收，历史签验不移用 |

本次仅静态比对。若未来必须越界修改才能保持当前入口、引用或解析成立，立即暂停受影响结论，交责任方核实授权与基线。尚未实测新旧运行的恢复兼容性。

## 四、后续切换条件尚不具备

已具备教学定义、前置验收、独立候选及可比对的差异。缺少人工确认、合并和正式采用决定，以及生产契约切换、课件、实验、发布、调度与 Toolkit 后续阶段的独立授权。下一步由课程负责人确认候选边界。生产维护者须另案评审第三节的协议、迁移与回退，再按获准范围验证真实工程、试学负担、版本、性能、故障与恢复。当前无此类实测结论。

- **缺陷与剩余风险。** CD-10 未发现 P0–P3。PR #56 末轮三项 P2 已补 T13 原子交错、T40 四轮各自六步对照、#48 依据与 GC 归因边界。三项 P3 已分开拒旧与合法重投、按实际限额约束判缓解、统一补做单价。复验见 [CD-09](review.md)第一、四至六节和 PR #56。新增六个时段共 330 分已计入。
- **隔离。** [M1 复审](../production/toolkit/m1-review.md)记录的 MBI-01–03 三项 P2（焦点、目录可见性与改宽）和 MBI-04–07 四项 P3（横滑提示、末尾换行、图名与色值）仅隔离样本接受，仍待原责任席按矩阵复验。C01–C08、V01–V16、构建身份和 legacy 默认路径不变。未安装或运行 Toolkit，未启动 M2。
- **停止与回退。** 缺证、漂移、越界或未结 P0/P1 均暂停交接，保留现场并退回原任务，整改后重新独审独验。直接停用候选即可沿用 main。若获准撤差异，先在候选分支以新提交撤本页，再撤五文件，逐项核对 main 的 Git 树、W/K、SYS、01A 摘要、01B 固定头、实验及发布状态。保留旧运行和原始记录，不改写历史。

## 五、本次不新增课件生产资格

- **01A** 见[冻结清单](../acceptance/01A/baseline.json)和[内容状态](../../content/STATUS.md)。内容 1.0.0、LDS 0.3.0，正文、ZIP、预览三项摘要相符。Content Ready、Built、Verified，S8 仅交付预览，L1 推演，未获 L2、未做 L3。正式发布清单为空，仍为 0/96。
- **01B** 为 [Draft PR #25](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) 的[固定头](https://github.com/linko-zhao/modern-backend-infrastructure/tree/0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137/docs/acceptance/01B)，42 件快照与教学提交相符。两批十组场景的七件实验文件摘要与原件吻合。B1 缺失的首次主读不能补零。B2 的 before、after 分别留有重发前订单和 outbox 计数 0/0、1/1。[历史隔离实验](migration.md)在此仅作 L2 查阅，未重跑。
- **01C** 仅 T01.04 迁移设计，须先有 K01 及订单原件的实际交接。按现行 S1，即使显式课号也须核授权、运行、占用及所有前课。未发布前课须有 Content Ready、完整候选与 Source v1 顶层 `content-ready`，预览目标跳过已达标课还要 Verified。主线只有 01A 状态，缺 01B 正式交接，#25 不能补足。另获授权后由生产方从 S1 复核，不能凭设计直接续课。

本次未执行选课、S1–S8、自动化、构建、课件制作、实验或发布，未核个人设备或仓外预览。人工确认前停在 Draft。

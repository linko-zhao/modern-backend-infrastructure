# Modern Backend Infrastructure Engineering

**客户端收到了 504，重试会不会再扣一次钱？** 这门课面向有生产经验的后端工程师。从一次超时追到实现分支、事务记录和故障现场，用能推翻自己判断的证据决定下一步。

**现在可读** [个人学习课件（01A、01B）](index.html#personal-heading) · [01A 冻结预览](docs/acceptance/01A/README.md)。现行课程用 Go 订单系统研究基础设施，仍按 W01–W32 和每周 A/B/C 三课组织。正式目录仍为 [0/96](index.html)。[01B](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) 仅为固定候选，不能据此开始制作 01C。

## V3 自学路线（正式规格候选，尚未生效）

候选把同一个超时问题带到 **Go 分布式交易基础设施**。一笔限价委托究竟冻结了多少钱，部分成交后还能撤回多少？沿同一工程，从查清一次尝试走到故障恢复后逐户对账。只用模拟资金和可回放数据，无需金融背景。

1. **先看入口。** 查[四项自测与补足方法](docs/curriculum-v3/course-positioning.md)，分别判断 Go、并发、数据库、网络基础是否够用。四项通过后，从[基础路线](curriculum-roadmap.md#v3-route)的 E0 · T01 读原订单证据。
2. **按自己的进度学。** 用[知识地图](knowledge-map.md#v3-knowledge)查先修，用[研究来源](research-sources.md#v3-research)核对版本、源码和实验依据。按可验证的阶段成果续学，不限周数、频次、课数或总时长。
3. **先看怎样毕业。** [总规格的毕业要求](curriculum-spec.md#v3-spec)说明怎样在基础路线独立走完 E0–E8。进阶深化工程，高级做专项或产品扩展，两级均可跳过。

这里提供学习设计。交易工程、配套实验与课件仍待实现和验证，候选不改变当前课号、选课、生产或发布状态。

## 从这里开始

| 你想做什么 | 入口 |
|---|---|
| 查看新一轮课程目录与发布进度 | [课程目录（index.html）](index.html)：**0/96**，首课为 **W01 · 01A** |
| 查当前 01A 的冻结版、离线预览和 S8 证据 | [01A 冻结入口](docs/acceptance/01A/README.md) · 内容 1.0.0 / LDS 0.3.0 · 未发布 |
| 查旧正式课、样板、Markdown 与验收原件 | [2026-12-14 历史归档](archive/2026-12-14/ARCHIVE.md) · [旧目录（当时 4/96）](archive/2026-12-14/index.html) |
| 查现行 32 周安排和订单实验 | [课程路线](curriculum-roadmap.md) |
| 查旧首周方案与实验判据 | [归档的第一周设计](archive/2026-12-14/week-01-design.md) |
| 查现行订单契约，或对照 V3 学习投入与毕业要求 | [课程总规格](curriculum-spec.md) · [V3 候选](curriculum-spec.md#v3-spec) |
| 找前置知识或复习旧机制 | [知识地图](knowledge-map.md) |
| 核对项目版本、源码入口和一手资料 | [研究来源](research-sources.md) |

## 新一轮与历史课件

当前课程从 **W01 · 01A** 重新开始，发布计数从零起步；新 01A 的文稿、构建、验收与恢复见[冻结入口](docs/acceptance/01A/README.md)。正式发布以课程目录为准。

旧 01A–01C、正式 02A、02A V2/V2.1、template-demo、02B Content Ready Markdown 和原 4/96 发布记录均已归档，不计入新进度。旧内容、依赖和原路径映射保存在同一基线快照中：

- [旧正式 01A](archive/2026-12-14/lessons/week-01/01a.html)。
- [02A V2.1 独立 HTML](archive/2026-12-14/samples/v2/week-02/02a.html)（历史非正式样板，可下载离线阅读）。
- [02B Markdown 与复审](archive/2026-12-14/content/02B/content.md)（历史 Content Ready，未发布）。
- [归档清单、固定 Git 引用、旧 URL 映射及 LDS 隔离验证记录](archive/2026-12-14/ARCHIVE.md)。

## 课程制作

- 在新会话用 [AGENT.md](AGENT.md) 的一句话启动或恢复一课。按[单课生产契约](docs/production/README.md)和 [MBI 领域门禁](docs/production/domain.md)执行，默认交付隔离预览。
- [Markdown 制作与内容进度](content/STATUS.md) 汇总当前候选、复核、页面与实验证据。制作无需 Learning Toolkit。
- [lesson-spec.md](lesson-spec.md) 定义每课的内容、实验取证与质量验收。
- [design.md](design.md) 定义独立 HTML 的版式、样式、交互和证据呈现。
- [公共模板说明](templates/lesson/README.md) 说明现有 builder；`samples/v2/template-demo/` 是原位保留的合成回归夹具，不是当前课件，归档另存固定基线副本。

新正式 HTML 按 `lessons/week-NN/` 组织，实验按 `labs/week-NN/` 组织；`labs/week-01/` 的统一订单实验原件继续供新 W01 使用。发布后的单课 HTML 可下载到本地浏览器离线阅读。

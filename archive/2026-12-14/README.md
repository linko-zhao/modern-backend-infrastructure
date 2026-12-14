# Modern Backend Infrastructure Engineering

面向有 Go / C++ 开发经验的后端工程师的 **32 周基础设施系统工程课程**。用同一套 Go 订单系统研究请求超时、事务持久化、消息重放、控制面收敛和故障恢复。每周聚焦一个工程问题，深入比较 2–3 个项目。

核心项目覆盖 Redis / Valkey、MySQL / InnoDB、Apache Kafka、etcd、Envoy 和 Kubernetes。课程用短交互演示、真实实验和口头复述学习，每周三次，约两小时。

## 从这里开始

| 你想做什么 | 入口 |
|---|---|
| 查看已发布的每日课件与课程进度 | [课程目录（index.html）](index.html) |
| 看 32 周安排，挑一个工程问题开始 | [课程路线](curriculum-roadmap.md) |
| 看首周怎么学、怎么验证超时后的订单状态 | [第一周方案](week-01-design.md) |
| 理解实验系统、投入时间和结业目标 | [课程总规格](curriculum-spec.md) |
| 找前置知识或复习旧机制 | [知识地图](knowledge-map.md) |
| 核对项目版本、源码入口和一手资料 | [研究来源](research-sources.md) |

## V2 样板预览（不计入正式进度）

- [02A · CPU 还没满，为什么 p99 先失控？（V2 独立 HTML）](samples/v2/week-02/02a.html) — [在线预览](https://linko-zhao.github.io/modern-backend-infrastructure/samples/v2/week-02/02a.html) · [在线目录与下载入口](https://linko-zhao.github.io/modern-backend-infrastructure/)。可下载该 HTML，离线直接阅读与操作。
- [原 02A 正式课件](lessons/week-02/02a.html) 保持不变；不将样板当作新增正式课。
- [V2 升级报告与验收记录](docs/v2/upgrade-report.md) — 教学、证据、页面、工程验证与后续迁移边界。

## 课程制作

- [AGENT.md](AGENT.md) 说明仓库结构、任务入口、文件命名和 AI 维护流程。
- [Markdown 制作与内容进度](content/STATUS.md) 说明仓库内选题、写作、本地核对和独立阅读复核；无需安装 Learning Toolkit。Markdown 源不计入正式发布进度。
- [lesson-spec.md](lesson-spec.md) 定义每课的内容、实验取证与质量验收。
- [design.md](design.md) 定义独立 HTML 的版式、样式、交互和证据呈现。

课程设计和首周样板方案已入库。后续 HTML 页面按 `lessons/week-NN/` 组织，实验按 `labs/week-NN/` 组织。发布后的单课 HTML 可下载到本地浏览器离线阅读。

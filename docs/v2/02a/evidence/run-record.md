# 实际证据与运行记录

记录日期：2026-12-06（北京时间）。来源状态、运行结果及未验证分开。原始数据不因后续 L1 参数修改而改变。

## 1. 本轮实际运行：Redis 隔离慢命令探针（L3 局部 / L2 可离线使用）

**证据 ID：L2-CI-REDIS-SLOW；L3-CI-REDIS-SLOW。** 同一真实运行，L3 为执行活动，L2 为随后离线诊断，不重复计作两次实验。

- [GitHub Actions 原运行](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47611386275)，workflow 结果 success；attempt 1，触发 SHA [c4235e2](https://github.com/linko-zhao/modern-backend-infrastructure/commit/c4235e2285126036fcba0ec16b65d25a1de0eafaf3bb6b459f82529afcd453d0)，run_id `mbi-02a-d3599daed45b025a`。GitHub Actions 是 CI 隔离 Linux 实例，不是用户 Mac 本机或生产。
- [原始 manifest](runs/47611386275/manifest.json) 记录开始/结束 UTC 05:06:05.222263 / 05:06:49.770540，对应北京时间 13:06:05–13:06:49；Ubuntu runner Linux x86_64，4 个逻辑核、AMD EPYC 9V45，16,367,500 KiB 主机内存；容器实际 2 CPU quota / 512 MiB / pids-limit 128。
- 实际 Redis 8.12.1、epoll、linux/amd64。repo digest `redis@sha256:0bcd6f821eb9c2f05eb90b2442f3dde12785a76d006f57b1c524a2ced486ff96`；本地 image ID `sha256:e59656e23f07f7d1326902626a6851094b10283e2e4235dd4e93fdc11588d3c9`。Redis reported git SHA `00000000`，不能证明镜像从 #6 源码 commit 构建。配置实际读取 io-threads=1、save=""、appendonly=no、slowlog threshold=1000 μs、max len=128。
- 6s 闭环 PING，每次回包后间隔 10ms、3s socket timeout，slow 在 ~1s 从独立连接有限 EVAL。基线/故障/恢复两组独立观察窗口、同一空实例；不是六台机器/六次重新部署，也不是恒定到达率。脚本回包必须是 12500002500000。无业务 API/订单数据库。不运行生产数据。
- 从该运行 artifact 下载 [summary.json](runs/47611386275/summary.json) 与六个逐请求、EVAL、SLOWLOG、INFO CPU/COMMANDSTATS/stats、DBSIZE 原始文件：第 1 轮 [baseline](runs/47611386275/r1-baseline.json) / [slow](runs/47611386275/r1-slow.json) / [recovery](runs/47611386275/r1-recovery.json)；第 2 轮 [baseline](runs/47611386275/r2-baseline.json) / [slow](runs/47611386275/r2-slow.json) / [recovery](runs/47611386275/r2-recovery.json)。下载原始字节未修改，manifest 哈希独立核对。短期 CI artifact 可能过期，保留完整文件在仓库。
- 清理：manifest 记录 attempted=true 与 confirmed_absent=true，验证本轮随机名称容器已不存在；空 keyspace 前后均为 0，有限 EVAL 不写 key、PING 均 PONG。镜像不删除；runner 生命周期结束。不是订单真值对账。

### 实际观测（显示到三位小数，原始值见 summary）

| 重复 / 窗口 | PING 成功 / 尝试 | 超时 / 其他错误 | 成功 p95 (ms) | 成功 p99 (ms) | 成功 max (ms) | EVAL 客户端 RTT (ms) | EVAL SLOWLOG (μs) | 相交 PING 数 / max (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 1 baseline | 591/591 | 0/0 | 0.107 | 0.131 | 0.412 | — | — | — |
| 1 slow | 590/590 | 0/0 | 0.113 | 0.138 | 8.467 | 15.116 | 14929 | 1 / 8.467 |
| 1 recovery | 591/591 | 0/0 | 0.101 | 0.115 | 0.129 | — | — | — |
| 2 baseline | 591/591 | 0/0 | 0.102 | 0.115 | 0.157 | — | — | — |
| 2 slow | 590/590 | 0/0 | 0.101 | 0.117 | 9.866 | 15.068 | 14878 | 1 / 9.866 |
| 2 recovery | 591/591 | 0/0 | 0.104 | 0.133 | 0.160 | — | — | — |

总计 3544 次 PING，3544 次成功，0 timeout、0 other_error。HTTP 拒绝、订单成功率、恒定发压 throughput 与普通命令队列长度不适用（不是 0）。基线 max 波动 0.157–0.412ms；注入 max 8.467–9.866ms；恢复 max 0.129–0.160ms。注入 SLOWLOG 执行范围耗时 14.878–14.929ms。两轮均仅有 1 次 PING 与 EVAL 客户端区间相交，该样本即该轮最大 RTT。对应图表宜使用 max 与 EVAL window，并并列 p99 和 n；不能只画 p99。

**能证明**：隔离环境中相同固定探针观测到一次慢脚本附近另一路 PING RTT 升高，撤去注入后样本最大值下降；与固定源码中的主执行路径相符。两次重复支持局部假设；执行时间与 PING RTT 是不同指标，不能把相交当微秒级因果证明。p99 在单个 1/590 样本异常时只排到第 585 位（nearest rank），并不直接显示这一个最大延迟；第二轮 recovery p99 甚至比 slow 高。因此即使看到显著最大 RTT 变化，也不能说总体 p99 显著上升。

**不能证明**：固定到达率下吞吐上限、完整订单 API p99、池/I/O 排队长度、CPU 局部饱和/因果、其他 Redis/Valkey 版本或多 io-threads 对照、独立主机实验波动、生产 SLO。未采每线程时序或 Envoy/Go/MySQL，不将它们绘为实测指标。INFO 前后快照仅辅助对照，不能定位某瞬时原因。

验证：在仓库根目录运行 `python3 -B docs/v2/02a/evidence/verify-probe.py docs/v2/02a/evidence/runs/47611386275`，独立计算成功分位/最大值、相交、哈希、两轮判据、版本/配置/隔离/清理。解析和一致性通过不等于验证来源真实性；本轮另外核对实际 GitHub Actions 成功状态、触发 SHA 与下载 artifact。学员未实际执行时，L3 仍标“学员待复现”。

## 2. 上游公开案例：Valkey I/O 线程过量对照（L2）

**证据 ID：L2-PUBLIC-VALKEY-CM4。** [Pushing the limits of Valkey on a Raspberry Pi](https://valkey.io/blog/testing-the-limits/)，David Tippett，2024-11-21；官方博客中作者展示的 benchmark 输出（见 Adding IO Threading）。[离线摘录的数据与来源元数据](runs/valkey-public-cm4.json) 只保留报告的数值和条件，不复制整篇或账号/地址，不尝试在当前设备超频。

环境：两台独立 CM4（server/client），服务端四核、8GB RAM，文中前一步将时钟由 1.5 GHz 调到 2.2 GHz；64-bit Raspbian，Docker Compose。配置显示 valkey/valkey:latest，未公布具体版本/commit/Digest，正文讨论 Valkey 8 系列。下面两组列出相同 benchmark 参数：SET/GET 各计划 1000 万次、pipeline depth=16、benchmark 生成线程 5；仅列作者报告的 I/O 线程配置和结果。

| 配置 io-threads | 命令 | 作者报告 req/s | 作者报告 p50 (ms) |
|---:|---|---:|---:|
| 5 | SET | 345494.75 | 0.911 |
| 5 | GET | 327858.09 | 0.879 |
| 2 | SET | 609050.44 | 0.831 |
| 2 | GET | 521186.22 | 0.719 |

该案例可以提醒学员：更多线程不保证更高吞吐，四核上 5→2 的报告结果与作者关于过量线程竞争 CPU 的解释一致。不是严格复现实验：没有原始逐请求记录、运行 ID、实际完成样本、p99、失败/超时数、精确时间窗口、重复波动、digest。作者前一个单线程结果使用 100 万次，不当作严格单变量对照。不要推断 9.2.1 下同样收益，不能证明因果、更不能作为本课 p99 或本机实测；缺失均保留 null。仅可用作选择证据/设计反例的真实公开案例。

## 3. 未验证清单与后续

| 项 | 状态 | 补验 |
|---|---|---|
| 本机 Docker | 未运行：客户端 29.4.0，orbstack context 的 socket 不存在；无本机实测 | 用户在可控环境开启 daemon 后运行 probe.py；本轮改用独立 CI |
| L1 144 组合 | 原模拟回归可运行 | #8 集成后仍需对照 U01–U06 |
| L2 慢命令局部 | 已取得 CI 原始记录，已核对 | #8 内嵌必要摘要/可定位原记录；不是全链路 |
| L2 I/O 对照 | 已取得官方博客公开案例；来源已注明，元数据与样本有缺口 | 不伪装为完整实测，按缺口设计自己的对照 |
| L3 Redis 探针 | 隔离 CI 两轮成功，清理已确认；用户本机待复现 | 固定版本/digest，报告本机结果与波动，不能保证同样数值 |
| L3 完整 POOL/IO/SLOW/SLOW-IO | 待补 W02B 读 API、固定发压、采集、MySQL 对账和恢复，尚无结果 | [完整链路实验方案](experiment-plan.md) |
| 上游真实源码测试 | #6 只读测试；本轮未编译/运行其测试套件 | 后续需要时依版本建立独立环境 |
| #8/#9 页面 | 未实现/未渲染 | 证据状态与 L1 独立、默认折叠、offline/browser/输出审查 |

本轮正式课件、W01 工程、路线、业务契约不改；手动探针 CI 不触发自动学习任务或发布。源码研究与真实记录继续由相应 ID 区分。

## 4. 本轮交付核验

- CI [47611386275](https://github.com/linko-zhao/modern-backend-infrastructure/actions/runs/47611386275) success，原始 artifact 中 manifest/summary/6 个观测文件完整；归档原始字节，7 个文件哈希与 manifest 一致，6 轮 3544 样本 independently recomputed。
- 本地 `python3 -B docs/v2/02a/evidence/test-evidence.py` 5 项通过：RESP 解析正常/异常、成功分位与无样本、真实归档复算、4 类合成篡改拒绝（另存临时副本，未修改真实证据）、公开案例缺失标记。测试只核验数据完整性与逻辑，不替代实际来源。
- `node docs/v2/audit/verify-models.cjs` 通过既有模型，包括 02A 144 参数组合及关键场景；静态 Markdown 相对链接与 Git diff whitespace 核对。无 HTML 渲染、无完整 W02 工程。

# 研究来源与版本基线
[V3 候选 · 按问题取证](#v3-research) ｜ 下列版本和来源沿用现行课程快照，周次及每四周维护规则只用于现行路线。
核对日期为 **2026-12-01（北京时间）**。版本表读取上游发布入口，表示课程设计时点能核实的稳定发布。实验镜像、CPU 架构、客户端及插件在制作对应课程时另做矩阵。保留实验日期和运行清单，以便多年后复现。

## 核心项目版本

| 项目 | 已查稳定发布 | 课程对照与状态 | 一手出处 |
|---|---|---|---|
| Redis Open Source | **8.12.0 GA** | 8.4 引入原子 slot 迁移，8.12 的 `CLUSTER MIGRATION STATUS` 汇报快照及增量阶段进度。7.2 起的 WAITAOF 用于比较持久化确认 | [发布](https://github.com/redis/redis/releases) · [8.12 正式说明](https://redis.io/docs/latest/develop/whats-new/8-12/) · [迁移命令](https://redis.io/docs/latest/commands/cluster-migration/) |
| Valkey | **9.2.1** | 9.0 引入原子 slot 迁移。9.2 GA 发布 forkless RDB，操作需明确启用；9.2.1 修复包含 forkless 保存与 IO 线程调整相关边界 | [9.2.1 发布](https://github.com/valkey-io/valkey/releases/tag/9.2.1) · [9.2.0 发布](https://github.com/valkey-io/valkey/releases/tag/9.2.0) · [原子迁移机制](https://valkey.io/topics/atomic-slot-migration/) |
| MySQL / InnoDB | **9.7.4.1 LTS**。较早 LTS 为 **8.4.13.1**。当前 Innovation 为 **26.10.0.1** | 9.7 LTS 作为主实验候选，8.4 LTS 用于兼容和内部行为对照，26.10 Innovation 按选题单独研究。三个 `.1` 版本由上游列出，实验环境须另核镜像或安装包。9.7.4 起使用 `VERSION_WITH_UPDATE()` 等接口读到四段版本，传统 `VERSION()` 仍返回三段 | [Community 下载线](https://dev.mysql.com/downloads/mysql/) · [9.7 发布记录](https://dev.mysql.com/doc/relnotes/mysql/9.7/en/) · [精确版本说明](https://dev.mysql.com/doc/refman/9.7/en/mysql-nutshell.html) · [8.4 发布记录](https://dev.mysql.com/doc/relnotes/mysql/8.4/en/) · [26.10 发布记录](https://dev.mysql.com/doc/relnotes/mysql/26.10/en/) |
| Apache Kafka | **4.4.0** | 4.0 起只支持 KRaft，KIP-848 GA。4.2 的 Share Groups 已可用于生产。4.4 的 Share Groups DLQ 另需 `share.version = 2`，注销 controller 需 `metadata.version = 4.4-IV2` 或文档所述支持级别 | [下载与版本](https://kafka.apache.org/community/downloads/) · [4.0 升级](https://kafka.apache.org/40/getting-started/upgrade/) · [4.2 发布](https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/) · [4.4 发布](https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/) |
| etcd | **3.7.4**。邻近稳定线 **3.6.17** | 3.7 发布 RangeStream、v3store 独立启动和 keys-only Range 优化。基于发行 tag 校验客户端与 Kubernetes 集成的功能及生效条件 | [发布](https://github.com/etcd-io/etcd/releases) · [3.7 公告](https://etcd.io/blog/2026/announcing-etcd-3.7/) · [3.6→3.7 升级](https://etcd.io/docs/v3.7/upgrades/upgrade_3_7/) |
| Envoy | **1.40.2** | 将 1.39 与 1.40 的行为变更作为双版本检查点。重点查 xDS、线程模型、超时和过载四个机制的实际生效条件。例如 1.40 的 changelog 明确对过载清理空闲 HTTP/3 连接引入 10 秒最短空闲期。文档站的 latest 可指向开发分支 | [版本历史](https://www.envoyproxy.io/docs/envoy/latest/version_history/version_history) · [1.40.0 变更](https://www.envoyproxy.io/docs/envoy/v1.40.2/version_history/v1.40/v1.40.0) |
| Kubernetes | **1.37.3**。邻近稳定线 **1.36.7** | 1.37 文档列出 `EtcdRangeStream` 为 Beta、默认启用。实验仍要确认接入 etcd 的实际能力和 API server 启用情况。同版 `WatchListCompression` 也是 Beta、默认启用。分别测量 etcd 存储端分块、API streaming list 与 watch cache 一致读 | [发布](https://kubernetes.io/releases/) · [1.37 细节](https://kubernetes.io/releases/1.37/) · [Feature Gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) |

## 一手资料索引

每组只列出本课程要用的切片。列出的源码目录、文件及搜索锚点用于安排源码追踪，实际调用链需在对应实验版本中核对。历史分支源码放在独立工作树，记录 tag、commit、文件位置、触发条件和验证结果。升级课额外保存兼容矩阵及回退点。

| 编号 | 研究问题与源码入口 | 一手资料 |
|---|---|---|
| RV1 | 8.x / 9.x 的 feature 和默认值是否改变？对发布 tag 与当前文档，确认命令、配置与兼容性 | [Redis 发布](https://github.com/redis/redis/releases) · [Valkey 发布](https://github.com/valkey-io/valkey/releases) |
| RV2 | 从命令排队到入内存、复制与落盘。Redis 在 `src/networking.c`、`src/server.c`、`src/aof.c` 和 `src/replication.c` 按行为找锚点，沿 tests/ 找反例 | [Redis 源码发布](https://github.com/redis/redis/releases/tag/8.12.0) · [延迟诊断](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/) · [持久化](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) · [复制](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/) · [WAITAOF](https://redis.io/docs/latest/commands/waitaof/) |
| RV3 | 迁移状态、IO 并行范围和 forkless 代价。先看发布记录及对应改动，再在 Valkey 自身 tag 核实入口，分别取同版本对照 | [Valkey 9.2.0 记录](https://github.com/valkey-io/valkey/releases/tag/9.2.0) · [Forkless RDB PR #4460](https://github.com/valkey-io/valkey/pull/4460) · [Redis 原子迁移命令](https://redis.io/docs/latest/commands/cluster-migration/) |
| MY1 | 双 LTS 和 Innovation 如何选基线、升级、回退 | [下载线](https://dev.mysql.com/downloads/mysql/) · [9.7 新特性](https://dev.mysql.com/doc/refman/9.7/en/mysql-nutshell.html) · [升级路径](https://dev.mysql.com/doc/refman/9.7/en/upgrade-paths.html) |
| MY2 | COMMIT、redo、binlog 与复制确认边界。跟踪锁、检查点、初始化及恢复日志，实测前记录 `sync_binlog`、`innodb_flush_log_at_trx_commit` 等设置 | [Redo](https://dev.mysql.com/doc/refman/9.7/en/innodb-redo-log.html) · [Binlog 参数](https://dev.mysql.com/doc/refman/9.7/en/replication-options-binary-log.html) · [半同步复制](https://dev.mysql.com/doc/refman/9.7/en/replication-semisync.html) · [时间点恢复](https://dev.mysql.com/doc/refman/9.7/en/point-in-time-recovery.html) |
| MY3 | SQL 层提交和 InnoDB 引擎边界。用 `sql/handler.cc`、`sql/binlog.cc`、`storage/innobase/` 作为定向入口，结合 `mysql-test`、锁观察和引擎状态验证异常路径 | [MySQL 开源仓库与 tags](https://github.com/mysql/mysql-server/tags) · [InnoDB 锁表](https://dev.mysql.com/doc/refman/9.7/en/performance-schema-data-locks-table.html) · [InnoDB Monitor](https://dev.mysql.com/doc/refman/9.7/en/innodb-standard-monitor.html) |
| KA1 | 实际打开了哪一版协议与功能？记录 broker、controller、客户端、`metadata.version` 等 feature level | [4.4 下载](https://kafka.apache.org/community/downloads/) · [4.4 发布](https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/) · [4.4 升级](https://kafka.apache.org/44/getting-started/upgrade/) |
| KA2 | Producer 批次、broker 副本、协调器、日志与 offset 的边界。按 tag 查 `Sender`、`ReplicaManager`、group coordinator 与 storage 模块，优先读相关测试 | [4.4 设计](https://kafka.apache.org/44/design/design/) · [Kafka tag 4.4.0](https://github.com/apache/kafka/tree/4.4.0) · [4.4 配置](https://kafka.apache.org/44/configuration/) |
| KA3 | KRaft 默认边界、增量再平衡、Share Groups 和远程存储。用发布文档判定 proposal 何时真正落地 | [4.0 升级](https://kafka.apache.org/40/getting-started/upgrade/) · [KIP-848 正式协议资料](https://kafka.apache.org/42/operations/consumer-rebalance-protocol/) · [KIP-932 发布证据](https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/) · [KIP-405](https://cwiki.apache.org/confluence/display/KAFKA/KIP-405%3A+Kafka+Tiered+Storage) |
| ET1 | 混合版本、v3store、租约及 keys-only 改动。阅读 3.7 公告与补丁发布，按服务器、客户端和 raft 模块分别固定版本 | [etcd 3.7 公告](https://etcd.io/blog/2026/announcing-etcd-3.7/) · [3.7.4 tag](https://github.com/etcd-io/etcd/releases/tag/v3.7.4) · [升级](https://etcd.io/docs/v3.7/upgrades/upgrade_3_7/) |
| ET2 | 跟一次 Range、watch 或 lease，定位 Raft 提案、MVCC 读写与持久层的接口。先找 API 保证，再读测试中的异常路径 | [3.7 API 保证](https://etcd.io/docs/v3.7/learning/api_guarantees/) · [源码 v3.7.4](https://github.com/etcd-io/etcd/tree/v3.7.4) · [Learner 设计](https://etcd.io/docs/v3.7/learning/design-learner/) |
| ET3 | 快照、压缩、慢盘与恢复 revision。验证 Raft snapshot、应用备份、MVCC compaction 和 defrag 的区别 | [性能](https://etcd.io/docs/v3.7/op-guide/performance/) · [维护](https://etcd.io/docs/v3.7/op-guide/maintenance/) · [灾难恢复](https://etcd.io/docs/v3.7/op-guide/recovery/) |
| EN1 | Router 的 overall/per-try timeout、重试资格、重试预算。查 `source/common/router` 与对应测试，确认配置和 access log 的解释 | [超时说明](https://www.envoyproxy.io/docs/envoy/v1.40.2/faq/configuration/timeouts) · [瞬态故障和重试](https://www.envoyproxy.io/docs/envoy/v1.40.2/faq/load_balancing/transient_failures) · [源码 v1.40.2](https://github.com/envoyproxy/envoy/tree/v1.40.2) |
| EN2 | worker 线程、连接池、熔断和过载拒绝分别计算什么 | [线程模型](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/intro/threading_model) · [Circuit Breaking](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/upstream/circuit_breaking) · [Overload Manager](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/operations/overload_manager) |
| EN3 | xDS ACK/NACK、Delta/SotW、依赖及 warming。对照实例级配置和业务探针 | [xDS 协议](https://www.envoyproxy.io/docs/envoy/v1.40.2/api-docs/xds_protocol) · [版本偏差与依赖入口](https://www.envoyproxy.io/docs/envoy/v1.40.2/configuration/overview/introduction) |
| KU1 | 区分版本支持、组件偏差、feature gate 与实际可用参数，跟踪同版本变更 | [1.37 发布详情](https://kubernetes.io/releases/1.37/) · [Skew Policy](https://kubernetes.io/releases/version-skew-policy/) · [Feature Gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) |
| KU2 | 缓存一致 List、API streaming list 与后端 RangeStream 的作用层次。源码以 apiserver watch cache 和 client-go Reflector 为入口 | [KEP-2340](https://www.k8s.dev/resources/keps/2340/) · [KEP-3157](https://www.k8s.dev/resources/keps/3157/) · [API Concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/) · [v1.37.3 源码](https://github.com/kubernetes/kubernetes/tree/v1.37.3) |
| KU3 | API 公平性、流量摘除与 Pod 关闭顺序，检查请求分类、端点条件、控制器观测时间 | [APF](https://kubernetes.io/docs/concepts/cluster-administration/flow-control/) · [EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) · [Pod 生命周期](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) · [Sidecar 生命周期](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) |

## 专题版本与横向资料

专题版本为研究快照。课程落地时同步核对 Go SDK、服务端、容器镜像以及实验 Linux 内核。横向项目以对应周的实际对照版本为准，一份扩展材料只回答一个机制问题。

| 编号 | 范围及版本 | 一手资料 |
|---|---|---|
| GR1 | grpc-go **1.85.0**。deadline、重试提交点、流控及版本支持 | [上游版本](https://github.com/grpc/grpc-go/releases) · [Deadline](https://grpc.io/docs/guides/deadlines/) · [Retry](https://grpc.io/docs/guides/retry/) · [Flow Control](https://grpc.io/docs/guides/flow-control/) |
| GO1 | Go **1.27.4**。用 1.25 对照容器感知 GOMAXPROCS，分开核查 GC、调度和 trace | [下载](https://go.dev/dl/) · [Go 1.25 变更](https://go.dev/doc/go1.25) · [Go 1.26 变更](https://go.dev/doc/go1.26) · [Go 1.27 变更](https://go.dev/doc/go1.27) · [runtime/metrics](https://pkg.go.dev/runtime/metrics) |
| LX1 | Linux 上游 stable **7.3.7**，longterm 线可用 **6.18.66** 作为对照。实际实验使用所选 Linux 主机/VM 的内核与发行版配置 | [上游版本](https://www.kernel.org/) · [cgroup v2](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html) · [PSI](https://www.kernel.org/doc/html/latest/accounting/psi.html) |
| OBS1 | OpenTelemetry Collector 发行版 **0.166.0**。组件成熟度单独记录，阅读队列边界、丢失与恢复 | [发行版版本](https://github.com/open-telemetry/opentelemetry-collector-releases/releases) · [Collector Resiliency](https://opentelemetry.io/docs/collector/resiliency/) · [Collector Scaling](https://opentelemetry.io/docs/collector/scaling/) |
| OBS2 | Prometheus **3.16.0**。标签、直方图误差与 remote write 的资源消耗 | [下载](https://prometheus.io/download/) · [Histogram](https://prometheus.io/docs/practices/histograms/) · [Remote Write](https://prometheus.io/docs/practices/remote_write/) |
| TP1 | Temporal Server **1.32.2**，Go SDK 主模块 **1.52.0**。查 History、Activity 的失败重试与 Worker Versioning，注意区分主模块和 contrib tags | [Server 发布](https://github.com/temporalio/temporal/releases) · [Go SDK 发布](https://github.com/temporalio/sdk-go/releases) · [持久执行](https://docs.temporal.io/durable-execution) · [Worker Versioning](https://docs.temporal.io/worker-versioning) |
| X1 | RocksDB 解释压缩和写放大；PostgreSQL 只对比 WAL/恢复；TiKV 只对比 region 迁移和所有权 | [RocksDB Compaction](https://github.com/facebook/rocksdb/wiki/Compaction) · [PostgreSQL WAL](https://www.postgresql.org/docs/current/wal-intro.html) · [PD 与 TiKV 调度](https://docs.pingcap.com/tidb/stable/tidb-scheduling/) |
| X2 | Debezium **3.7.1.Final**。只接 MySQL CDC，锁定 row-based binlog、快照及位点语义，核对发行版支持矩阵 | [项目发布入口](https://debezium.io/) · [MySQL Connector](https://debezium.io/documentation/reference/stable/connectors/mysql.html) |
| X3 | JetStream 对比消息确认，Flink 对比 checkpoint 与回放，Cilium 与 containerd 作为网络和生命周期补充 | [JetStream 消费](https://docs.nats.io/nats-concepts/jetstream/consumers) · [Flink 状态快照](https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/state/checkpoints/) · [Cilium Endpoint 生命周期](https://docs.cilium.io/en/stable/security/policy/lifecycle/) · [containerd runtime v2](https://github.com/containerd/containerd/blob/main/core/runtime/v2/README.md) |

## 真实故障与可迁移证据

| 编号 | 原始材料 | 用法与归因边界 |
|---|---|---|
| INC1 | GitHub 2018-10-21 的 MySQL 网络分区相关事故及后续分析。[原事故报告](https://github.blog/news-insights/company-news/october21-incident-report/) · [工程补充分析](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/) | W09–W12、W28：画切换、数据安全和积压时间线。保留原文对拓扑、时间及恢复难点的描述，课堂实验用合成拓扑 |
| INC2 | Cloudflare 2019-07-02 规则部署导致 CPU 放大。[详细报告](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/) | W21、W30、W31：研究过载触发、全网变更范围及放量。报告中的真实案例归属 Cloudflare，课堂重现使用单独的合成负载 |
| INC3 | Google SRE 对级联故障的工程经验。[Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/) | W04、W30–W32：建立过载、容量下降、重试与恢复的假设。在本地对照中重新测量阈值 |
| PERF1 | etcd 官方性能材料及可重复的压测入口。[etcd Performance](https://etcd.io/docs/v3.7/op-guide/performance/) | W09、W12、W23：从工作负载、节点规格和磁盘延迟确定对照条件。引用表格需保留其历史版本和硬件条件 |

## 证据维护

1. 版本卡写明官方链接、发布状态、文档版本、tag/commit、默认值、必要 feature gate、客户端兼容、实验 digest 和日期。
2. 区分「已发布且默认启用」「已发布需显式配置」「实验性或预览」「提案或状态待证」。例如 Redis 8.12 是 GA，Valkey forkless RDB 随 GA 发布但需启用，Kubernetes 1.37 的 `EtcdRangeStream` 为 Beta。KIP、KEP 或 PR 只有设计文档或合并证据时，保留该证据级别并继续查发布记录。
3. 机制主张用原始文档加版本匹配的源码或测试支撑。绘图中的每条调用箭头标注同步、异步、配置依赖或推断。可在对应版本通过测试、断点、日志、profile 或 trace 取证。
4. 性能数字携带机器、数据规模、请求分布、组别、样本数、时间窗、统计口径及失败样本。发布方的数字用于形成待验证问题，本课结论来自能重跑的实验。
5. 每四周检视 Security、Release Notes、升级文档及固定入口。把 patch 更新和架构切换分别记录，升级组通过健康与业务一致性对账后才替换基线。

<a id="v3-research"></a>

## V3 候选 · 按问题取证

[专题路线](curriculum-roadmap.md#v3-route) · [知识先修](knowledge-map.md#v3-knowledge) · [固定源码入口与实验判据](docs/curriculum-v3/knowledge-mapping.md#六线各取一条可证伪路径)

上表编号用于找一手资料。候选按机制和学习进度安排研究。先用[课程定位第四节](docs/curriculum-v3/course-positioning.md)的提交与符号定位历史局部核读，再对照将要使用的实际版本。完整调用链、测试运行和以下实验均待验证。沿链组件标部署状态、因果方向与判别信号，未部署只作反事实。工程实现用 Go，按需读上游原生代码，无双语言实现要求。

### G1 的六条必修路径

| 研究线与来源 | 从哪个分支追到什么证据 | 独立对照要排除的误判 |
|---|---|---|
| Envoy · N · EN1 | T01 从 `Filter::onResponseTimeout` 查整体时限与流重置。T04.04–05 禁代理重试，核访问日志、超时计数和实际尝试 | 区分单次与整体时限。流断后仍须向下查事务 |
| MySQL/InnoDB · DB · MY1–3 | 同一 504，沿 `ha_commit_trans` 查语句与会话、引擎、redo 和 binlog。T04 固定刷盘条件，等长延迟只移到提交前或后 | 核首尝试终态与重发前独立主读。T17 另验崩溃重投，一笔成交须对应一完整结算批 |
| Kafka · KF · KA1–3 | T09.05 从 `appendRecords` 追延迟确认。三副本、最小同步副本数 3、`acks=all`，保持控制器多数，只停一个跟随 broker | 对齐分区 ISR、错误、重试与复位查重。控制器多数存活仍可能拒写 |
| Redis/Valkey · RV · RV1–3 | T13 固定一款，从 `processInputBuffer` 追到命令分派和条件写。先换到达顺序，再按 E3 分跑两轮同键交错 | 比命令、缓存版本与主读。原子更新须保住 v2，隔离坏例须检出 v2 回退到 v1。结论不外推另一款 |
| etcd · D · ET1–3 | T22.10–12 从 `lessor.Revoke` 查关联键删除。应用集群暂停旧者，对照保留与撤销租约，再单换锁序 | 关联键修订、数据库守卫提交和整步效果逐项核验。删键不足以证明旧写被拒 |
| Kubernetes · U · KU1–3 | T25 从 `ListAndWatchWithContext` 查初始化回退。固定服务端、对象和初始化，只换是否重连 | 查实际请求、relist、对象与缓存版本、新连接。不能由开关推断回退或切流 |

**另查 Go Runtime（GO1、J6）。** T28 依[工程路线第三节](docs/curriculum-v3/engineering-roadmap.md)追 `gcStart` 触发和测试。T31.16、T32.12 对齐两路实测、trace 和锁轨迹，分配、暂停、assist 按同进程同窗取差分，重启分段，缺采标缺。没有暂停或 assist 增量仍不能排除全部 GC 开销，锁等待并发出现也不足以定因。基础保留准入干预和替代解释检验，单改 GC 参数属选修。

### 怎样交出可复核的结论

- **核版本与实现。** 从发布记录追到实际 tag、提交、路径、符号和配置，核默认值、特性门槛、客户端、镜像摘要与实验环境。逐线标状态归属、调用边、正常与异常分支、测试输入和断言。分别登记读源码、读测试、执行测试。首次关键机制深读，新增分支补证，引用同一有效原件须写适用前提。
- **预测后独立验证。** 先写改变条件后的预测和反证。T01 只读，E1 才做代理与数据库的真实对照。逐线在获授权的隔离环境取本人 L3，固定其余条件，按运行号串起基线、单变量故障、恢复和清理。交原件、工程选择与撤销条件。L1 推演与 L2 诊断不能抵扣实测。性能先建可复算基线，每组每档至少两轮独立运行，绝对目标只作挑战。
- **单列 G5 跨版本证据。** 按[单元表](docs/curriculum-v3/weekly-mapping.md) T33.KF.S、T33.KF.T、T33.03–09 和 T33.12 查真实变更、实现和测试。固定环境与负载，分轮核旧版、混部、二进制替换完成、开启特性、换客户端。交兼容矩阵、实际触发信号和可退切点的旧版读写证据。未触发则重选重验，越界禁强降。按[毕业判据](docs/curriculum-v3/assessment.md)验收，不据资料快照推断已部署或已获生产资格。

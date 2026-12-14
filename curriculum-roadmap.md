# 32 周课程研究路线

每周共三次学习。表内「重点」决定源码与实验深度，「沿链」决定必须画入的节点和观察信号。每周的跨版本列只要求调查一个可验证差异。标为「核查」的内容先验环境，缺少确认时保留研究问题和同版本实测。资料编号见 [研究来源](research-sources.md)，知识编号见 [知识地图](knowledge-map.md)。

课程先后与知识前置由本路线和知识地图确定。按[生产契约](docs/production/README.md)和[选课与证据规则](docs/production/domain.md)核对 A/B/C 的先修、已有候选、实际交接与回访。[Markdown 内容进度](content/STATUS.md)与[正式课件进度](index.html)独立记录；Markdown 审查不代表已发布或已完成当周实机实验。

## 第一阶段 · 请求路径、排队与反压

**出关证据**　能从一次客户端超时区分未知结果、排队、争用和有意拒载。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W01 · 客户端超时，订单到底成功了吗？ | **Envoy、MySQL**。沿链 Go 请求上下文、Kafka outbox、Redis 投影、多副本入口 | 分开 overall timeout、per-try timeout、事务提交及响应丢失，跟踪 Envoy Router 与事务提交入口，构造结果未知窗口 | Envoy 1.40.2 文档和配置为主。梳理 1.39→1.40 变更是否触及本课配置，并列 MySQL 8.4 / 9.7 LTS，先确认行为契约 | 真实订单提交后延迟首个响应，与提交前失败对照。按 request_id 查订单与 outbox，尝试同 ID 重试。产出一条因果时间线。K01 入门 |
| W02 · CPU 还没满，为什么 p99 先失控？ | **Envoy、Redis / Valkey**。沿链 Go 入口、MySQL 回源 | 追踪 Envoy worker、连接池等待和缓存请求分发，区分连接、请求和命令队列 | Redis 8.10→8.12、Valkey 8.x→9.2。优先查 IO 线程适用范围和默认值，源码核对指令执行边界。RV1/3、EN2 | 恒定到达率阶梯上压，改变缓存 IO 线程设置或 Envoy 并发上限，各轮只改一个变量。记录吞吐、错误、p99、排队及未完成样本。回访 W01/K01 |
| W03 · 线程多了，为什么事务吞吐反而降？ | **MySQL、Go Runtime**。沿链 Envoy、缓存 miss | 追踪连接占用、记录锁等待、死锁处理和 goroutine 堵塞。CPU 火焰图和阻塞 profile 各有观察边界 | MySQL 8.4→9.7 核查锁观察接口差异，补做精确服务版本读取。Go 1.27 复核 scheduler trace 和指标口径。MY2/3、GO1 | 对同一库存行并发更新，对照分散更新。在两种连接池上限下关联合适的等待数据，解释瓶颈怎么移动。回访 W01–W02/K01–02 |
| W04 · 下游变慢时，应当从哪一层停止接活？ | **Envoy、Kafka、gRPC**。沿链 MySQL、Redis、业务 Worker | 比较 retry budget、流控窗口、生产者缓冲队列和 broker quota，跟踪上游拒绝与重试倍数 | Envoy 1.39→1.40 核查重试和过载动作，可选比较 1.40 HTTP/3 空闲连接过载清理约束。Kafka 4.4 记录 producer/client 版本、缓冲默认值和配额。EN1/2、KA1/2、GR1 | 暂停投影并另设限速生产客户端，让请求与积压有独立观测。对照无控制和边缘限额 + 有界队列，在 outbox 解耦和 outbox 超龄触发准入限制两种条件下，观察积压是否影响同步入口。回访 W01–W03/K01–03 |

## 第二阶段 · 持久化与异常恢复

**出关证据**　能为同一笔订单画出 COMMIT、确认、刷盘、复制和恢复判据。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W05 · 写入成功到底确认了什么？ | **MySQL、Kafka、Redis / Valkey**。沿链 Envoy 响应 | 追踪 redo 与 binlog 组提交、producer ack / ISR、WAIT 与 WAITAOF 的边界，区分进程状态、OS 缓存和持久介质 | MySQL 8.4 / 9.7；Redis 7.2 引入 WAITAOF，按当前实现验参；Kafka 4.4 对照确认配置。MY2、KA2、RV2 | 让同一订单在事务、事件和投影上分别达到不同确认点后终止选定进程，逐层对账。记录进程崩溃场景和独立的主机断电假设。回访 W01、W03/K01、K03 |
| W06 · 重启后，谁从哪条日志找回状态？ | **MySQL、Redis / Valkey**。沿链 Kafka 重放、Go API | 按检查点、redo 重放、AOF/RDB 加载与尾部处理区分恢复路径。记录启动到可读可写的时差 | MySQL 8.4 / 9.7 核查 redo 与启动参数；Redis 7.0+ 多文件 AOF 与旧布局使用独立样本。MY2、RV2 | 用合成订单写入固定序列，在预定事件边界退出进程。对照重启后的序号、加载日志、可用时刻和外部对账。回访 W05/K05 |
| W07 · 后台快照为什么会拖慢前台？ | **Redis / Valkey、etcd**。沿链 Linux、MySQL 写入 | 比较 Redis fork/COW、Valkey 后台线程快照，辨别 etcd Raft snapshot、MVCC compaction 与 bbolt defrag | Valkey 9.2 的 forkless RDB 发布且可选启用，对照同版本 fork，Redis 作为额外对照。etcd 3.7 查维护语义。RV1/2/3、ET1/3 | 固定写负载，记录快照期间 RSS、故障前后 p99 和恢复检查。在独立副本检查 etcd compaction/defrag 两项操作各自对 revision 可读性和文件的影响。回访 W02、W05–W06/K02、K05–06 |
| W08 · 为什么维护债务会突然挤压线上写入？ | **MySQL、Kafka**。沿链 Linux、RocksDB | 研究 checkpoint age、脏页与 log cleaner 的资源竞争。把逻辑写、物理 I/O 与尾延迟放在同时间轴 | MySQL 8.4 / 9.7 核查 redo 容量参数与指标；Kafka 4.4 的 cleaner 配置与日志实现，RocksDB 只读机制。MY2/3、KA2、X1 | 在有磁盘配额的实验环境对比隔离卷与共用受控卷，执行同一持续负载和一个维护动作。检查速率回落后债务是否释放。回访 W03、W05–W07/K03、K05–07 |

## 第三阶段 · 复制、仲裁与读一致性

**出关证据**　能预测网络、存储或单副本故障时，哪里失去写权，哪里只读到旧数据。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W09 · 失去一个成员时，哪些写会失败？ | **Kafka、etcd**。沿链 Kubernetes API、MySQL outbox | 分离 KRaft controller 多数、partition leader / ISR 和 etcd voter 多数。追踪提交、应用与领导权信号 | Kafka 3.9 的 ZooKeeper/KRaft 对照到 4.0 起 KRaft-only，再查 4.4 metadata.version；etcd 3.6→3.7 查实际升级约束。KA1/3、ET1/2 | 分别隔离控制器、Kafka 数据副本、etcd voter。单场景一次只隔离一类，记录 controller leader、ISR、produce 与 etcd 写。回访 W01、W05/K01、K05 |
| W10 · 有副本时，为什么切换仍会失去可用性或最新写入？ | **MySQL、Redis / Valkey**。沿链 Envoy 失效检测、etcd | 追踪半同步或异步 ack、应用落后、客户端重连与 Redis Sentinel 提升。记录旧主的写入冲突窗口 | Redis 8.x 与 Valkey 9.2 分别核对 Sentinel/复制文档与测试，MySQL 8.4 / 9.7 核对半同步回退条件。RV2/3、MY2 | 短时隔离复制链路，分别运行异步与该拓扑支持的半同步对照。量化失效检测、客户端重路由、可见版本与缺口。回访 W05、W09/K05、K08 |
| W11 · 哪种读取可以证明看见了先前那次写？ | **etcd、MySQL、Redis / Valkey**。沿链读模型、K8s resourceVersion | 对照 etcd Range 读一致性，MySQL 快照与副本延迟，缓存业务版本。追踪一次带客户端时序的可见性 | etcd 3.6 / 3.7 查保证和回归测试；MySQL 8.4 / 9.7 校验事务隔离示例。ET1/2、MY2、RV2 | 写入后立即分别查主、延迟副本、缓存和 etcd 的两个读模式。做受控读写历史，给出陈旧读证据及业务修复。回访 W05、W09–W10/K05、K08–09 |
| W12 · 慢节点与网络分区怎样表现出不同的恢复轨迹？ | **etcd、Kafka**。沿链 Kubernetes 可用性、Envoy 数据路径 | 比较 heartbeat、任期变化、慢刷盘和副本重新追赶。同步记录受影响的 RPC 与节点视角 | etcd 3.6→3.7 对照 v3store 启动路径和新增的请求延迟指标，避免用同名假定旧版也提供；Kafka 4.4 比较隔离 controller 与 broker 的信号。ET1/3、KA1/2 | 对照受限 I/O 与成员间断连，恢复后观察短反复选主与稳定窗口。故障历史明确记录参数和时间。回访 W06、W09–W11/K06、K08–10 |

## 第四阶段 · 异步一致性、所有权与回放

**出关证据**　能证明消息重复、乱序、Worker 失联或版本变更时，订单副作用如何收敛。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W13 · 事务发出了事件，谁能保证副作用只发生一次？ | **MySQL、Kafka**。沿链 Redis 投影、Envoy 重试 | 源码定位 producer sequence / fencing 与事务边界，比较 outbox 双写窗口及 Kafka 事务覆盖范围 | Kafka 4.4 核对 broker/client 的幂等默认值与事务模式。MySQL 8.4 / 9.7 验唯一键及 COMMIT 行为。KA2、MY2/3 | 分别在写入后未发布、发送后未标记、消费副作用后未提交 offset 停 Worker。统计业务副作用与重复尝试。回访 W01、W05、W09/K01、K05、K08 |
| W14 · 重放与乱序会把订单投影退回旧状态吗？ | **Kafka、Redis / Valkey**。沿链 MySQL 权威真值、Flink checkpoint | 比较 partition 内顺序、业务版本、保留与压缩，追踪缓存端原子条件更新 | Kafka 4.4 对照 retention/compaction 与所用压缩配置。Redis / Valkey 用各自 tag 核查条件更新路径和兼容性。KA2、RV1/2、X3 | 刻意重复、延迟并乱序输入投影，再从可用 offset 重建到新缓存。比较旧缓存及 MySQL 对账结果。回访 W06、W11、W13/K06、K10–11 |
| W15 · Worker 停顿后回来了，为什么还能尝试写？ | **Kafka、etcd**。沿链 MySQL fencing、K8s Lease | 研究再平衡、group epoch、etcd lease、旧 owner 恢复。让真正接收副作用的 MySQL 检查 epoch | Kafka 4.0 KIP-848 GA，对照 classic / consumer，记录客户端支持；etcd 3.7 对照 lease/revision。KA3、ET2 | 暂停旧 worker 令所有权被接管，再恢复它。区分 broker 拒绝提交和 MySQL 拒绝旧 epoch 写。回访 W09、W11、W13/K08、K10–11 |
| W16 · CDC 追得上时，事件 schema 仍会破坏旧消费者吗？ | **MySQL、Kafka、Debezium**。沿链 Redis 投影、Go producer | 对比 outbox 轮询和 binlog CDC 的可见性、位点、快照与 schema 语义。限于一张表和一个兼容性变更 | MySQL 8.4 / 9.7 对应 Debezium 支持矩阵与 Kafka 4.4 Connect 端。安装前核对 connector 版本、认证与 binlog 前置。MY2、KA1/2、X2 | 暂停 CDC 后写入一组向后兼容的字段变化和一组不兼容样本，比较滞后、恢复、旧消费者结果和 DLQ 设计。回访 W13–W15/K11–13 |

## 第五阶段 · 控制面与流量收敛

**出关证据**　能沿 API 写入、控制器、xDS 分发到真实探测解释新旧流量并存窗口。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W17 · 配置已经 ACK，为什么请求还走旧路径？ | **Envoy、Kubernetes、etcd**。沿链 订单 API、EDS 转换器 | 分解 controller reconcile、EndpointSlice、xDS 版本/nonce、ACK/NACK、warming 和各实例生效时点 | Envoy 1.40 核查 xDS 资源与依赖，比较 SotW/Delta 的可观察差异；K8s 1.36→1.37 校验 EndpointSlice schema。EN3、KU1/3、ET2 | 先发一版不可接纳资源，再发合法资源伴随 endpoint 更新。每实例记录接收、实流量切换和用户响应，找 ACK 的局限。回访 W09–W10、W15/K08–09、K12 |
| W18 · 控制器重连后，为什么一次 relist 会打满 API？ | **Kubernetes、etcd**。沿链 多个 controller、Envoy 端点更新 | 追踪 List/Watch、watch cache、resourceVersion、压缩后的重建与事件积压 | KEP-2340、KEP-3157 分开阅读。比较 1.36 / 1.37 的请求路径。1.37 的 WatchListCompression 与 EtcdRangeStream 均为 Beta，分别确认客户端、API server 和后端的实际配置。KU1/2、ET2/3 | 用小型对象集同步重启多个测试 watcher，对照 List+Watch 与支持的 streaming list。记录首屏时间、etcd/API 负载和放大倍数。回访 W11、W17/K10、K14 |
| W19 · API 请求过载时，谁还能先执行？ | **Kubernetes、Envoy**。沿链 etcd、重连客户端 | 比较 APF 分类、seat、排队与 Envoy 负载拒绝，保留两套独立指标 | APF v1 API 与 1.37 行为对照；Envoy 1.39→1.40 核查过载管理与统计。KU1/3、EN2 | 让低优先级 bulk readers 高并发读取，混合控制面健康流量和业务探针。对照公平性配置及拒绝信号，观察下游存储负载。回访 W02、W04、W18/K02、K04、K15 |
| W20 · Pod 正在终止时，如何保护在途请求？ | **Kubernetes、Envoy、gRPC**。沿链 Go API、数据库连接 | 对齐 readiness、terminating、serving、EndpointSlice 传播、Envoy drain 与 gRPC 连接更新 | 核查目标版本的终止端点条件与 kube-proxy/Envoy 路由行为，单独对照 native sidecar 终止顺序的 GA 基线及 1.37。KU1/3、EN3、GR1 | 用长请求和短新请求混合滚动发布。对比 drain 顺序与超时，记录重试、重连和未知结果，确认 MySQL 真值。回访 W01、W04、W17–W19/K01、K04、K14–15 |

## 第六阶段 · 运行时、宿主资源与观测可靠性

**出关证据**　能在遥测缺失或多个资源同时报警时，提出替代观测和可验证干预。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W21 · 机器不忙，为什么容器仍被 CPU 饿住？ | **Linux、Go Runtime、Kubernetes**。沿链 Envoy、应用队列 | 区分 cgroup throttling、runnable 等待、GOMAXPROCS 和 GC assist。跟一条 runtime trace | 对照 Go 1.24→1.25 的容器感知 GOMAXPROCS 与 1.27 当前规则，核对 cgroup v2 CPU 统计。GO1、LX1、KU1 | Linux 环境用同一配额比较默认与显式 GOMAXPROCS，跨 over-capacity 边界量化延迟、错误和调度证据。回访 W02–W03、W19/K02–03、K15 |
| W22 · 为什么 RSS 增长会先打坏一个看似无关的组件？ | **Linux、Redis / Valkey、Go Runtime**。沿链 Kubernetes、MySQL page cache | 区分匿名内存、COW、页缓存、回收、OOM、对象存活与释放到 OS 的边界 | Valkey 9.2 可选 forkless 对照 fork；Go 1.26→1.27 用运行时指标和实际 GC 配置校准。RV3、GO1、LX1 | 在固定内存边界中维持正常 API 流量并触发缓存快照，联合 `memory.events`、PSI/RSS 和业务错误率。回访 W03、W07、W21/K03、K07、K17 |
| W23 · 磁盘慢和网络慢为什么可能看起来一样？ | **Linux、Kafka、etcd**。沿链 MySQL、OTel | 比较阻塞 I/O、fsync 长尾、套接字等待和重传。将两个本地压力实验的时序对齐 | 核对实验内核的 I/O 控制能力、PSI 与所用磁盘拓扑；Kafka 4.4 与 etcd 3.7 记录原样指标名和单位。LX1、KA2、ET3 | 分别对日志盘限速与对实验链路加延迟。观察 broker/etcd 写入，互换诊断路径检查反证。第二故障只在第一轮复位后启用。回访 W07–W08、W12、W21/K07–09、K17 |
| W24 · 监控后端不可用时，业务和证据会先失去什么？ | **OpenTelemetry、Prometheus、Envoy**。沿链 Go 服务、Kafka lag | 研究 exporter 队列、memory limiter、指标高基数、直方图和聚合误差。保留独立采样 | 固定 Collector 发行版并核查 exporterhelper 行为。Prometheus 对照 classic/native histogram 与 remote write 协议设置。OBS1/2、EN2 | 关闭实验遥测接受端，比较有界队列、丢弃和恢复。用 Envoy access log 及客户端侧日志校验实际业务健康。回访 W04、W18–W19、W21–W23/K04、K15、K17 |

## 第七阶段 · 数据移动、升级与恢复

**出关证据**　能设计一次有明确回退点的在线演进，并验证恢复后的业务状态。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W25 · 在线迁移时，谁拥有某个 key 的写权？ | **Redis / Valkey、Kafka**。沿链 MySQL 业务版本、TiKV region | 追踪迁移状态与路由重定向、Kafka partition 变动与 producer 分区选择，区分两种数据所有权 | Redis 8.4 原子 slot 迁移到 8.12 进度增强，对比 Valkey 9.0 起原子迁移以及 legacy 路径。RV1/3、KA2 | 迁移热点 slot，并单独执行 Kafka partition 扩展实验。以同 key 哨兵序列对账，区分缓存迁移与 Kafka 旧记录的位置。回访 W11、W14–W15/K10、K12–13 |
| W26 · 历史数据变远以后，恢复速度受哪段链路限制？ | **Kafka、MySQL**。沿链 对象存储、Linux、RocksDB | 对比 Kafka remote tier 的元数据/读取、MySQL 备份链与 binlog 保留。分析回放时读放大和跨层限额 | KIP-405 与 Kafka 4.4 KIP-1241 延迟上传作为独立切片。验证 RemoteStorageManager 插件和配置，MySQL 8.4/9.7 核对 PITR 路径。KA1/2/3、MY2、X1 | 基础实验用本地历史重放和 MySQL 时间点恢复对账。扩展 profile 预置可用 plugin 后在同数据量下对比冷读等待与资源影响。回访 W07、W14、W23、W25/K07、K13、K17、K19 |
| W27 · 二进制升级完，何时已经无法靠回退二进制恢复？ | **Kafka、etcd、Kubernetes**。沿链 Envoy xDS 兼容、客户端 | 分解二进制、协议、功能级别、磁盘格式、控制面版本偏差。追踪一个已启用功能的回退限制 | Kafka 4.3→4.4 的存储格式化和 metadata.version；etcd 3.6→3.7 独立；K8s 1.36→1.37 按 skew policy 及集成版本核查。KA1、ET1、KU1 | 必做 Kafka 混合版本演练，升级二进制前后各测一次，单独启用选定功能后评估回退。另两项目交付小兼容矩阵及一条需验证前提。回访 W09、W17、W20、W25/K08、K14、K16、K19 |
| W28 · 从备份恢复之后，为什么读到订单也不算恢复完成？ | **MySQL、Kafka、etcd**。沿链 Redis 重建、Envoy 流量切回 | 对齐 MySQL PITR、outbox 重发、consumer offset 和 etcd snapshot revision。评估 RPO/RTO 与顺序风险 | MySQL 两条 LTS 各自工具链，etcd 3.7 核对 revision bump/mark compacted 与 watcher 行为，Kafka 核对保留窗口。MY2、ET1/3、KA2 | 隔离环境恢复到故障前选定点，重建缓存并校对 outbox/offset，验证探针及业务关键不变量再开放流量。回访 W05–W06、W10、W14、W24、W27/K05–06、K09、K13、K18、K20 |

## 第八阶段 · 工程迁移、可靠性与综合演练

**出关证据**　用两组诊断对照、一份 ADR 和 90 秒口述说明改动如何降低业务影响及其剩余风险。

| 周 / 工程问题 | 重点与沿链 | 研究深度 | 版本切面与一手资料 | 综合实验、判据与回访 |
|---|---|---|---|---|
| W29 · 持久工作流重跑时，如何避免扣库存两次？ | **Temporal、MySQL、Kafka**。沿链 Go Worker、etcd epoch | 区分 Temporal Event History、Workflow Replay、Activity 重试、幂等键与补偿，比较业务 outbox 负担 | 核验 Temporal Server/Go SDK 版本和 Worker Versioning 发布状态。Kafka 对照 4.4 share group 的交付与副作用边界。TP1、KA1/3、MY2 | 在数据库扣库存之后、Activity 完成被记录之前杀 Worker。对账执行尝试与副作用，重放历史并核对补偿。回访 W13–W15、W28/K11–13、K20 |
| W30 · 缓存故障为何会拖垮入口和数据库？ | **Envoy、Redis / Valkey、MySQL**。沿链 Kafka、K8s、OTel | 量化缓存 miss、回源、重试与排队的正反馈。比较并发上限、回源合并、短路和降级 | Envoy 1.40 核查 retry budget 和 overload 设置；分别记录所选缓存版本与 MySQL LTS 在过载业务上的响应。EN1/2、RV2、MY2、INC2 | 先保持负载再抬高缓存错误率，以相同种子对照只开一种隔离措施。跟踪队列、尝试倍数、数据库和投影恢复。回访 W01–W04、W19、W21–W24、W29/K01–04、K15、K17–18、K21 |
| W31 · 新版上线后，哪个指标决定继续放量？ | **Envoy、Kubernetes、Prometheus**。沿链 MySQL 真值、Kafka backlog | 设计 SLI 判据、版本维度与样本量约束，按变更阶段检查 rollout、路由、业务与观测 | 比较上一阶段冻结版本与新 patch。复核 EndpointSlice 和采样/聚合配置，记录 direct rollback 与状态回退边界。KU1/3、EN1/3、OBS2 | 让小比例金丝雀存在轻微慢路径。用固定请求开关、最小观察窗口、用户错误与异步积压做准入，样本不足时维持当前流量比例，达到停止条件时按计划回滚。回访 W20、W24、W27–W30/K16、K18、K20–22 |
| W32 · 能否用证据证明故障停止传播且数据修复完成？ | **Envoy、MySQL、Kafka**。沿链 Redis / Valkey、etcd、Kubernetes、遥测 | 从一条超时贯穿提交、投影、平台和遥测，要求定位每个边界与恢复条件。关联历史证据和一个版本变化的反事实 | 冻结全栈 manifest，选择 W27 证实的单一版本差异作对照，解释触发条件和上线回退点。使用 INC1–3 校对复盘结构 | 注入提交后断响应和消费停顿两个相继事件，独立重跑一项缓解措施。提交时间线、订单和事件对账、RPO/RTO、读写可用性、恢复证据及 90 秒口述。回访 W05、W13、W20、W24、W28–W31/K05、K11、K16、K18、K20–22 |

## 期末检查

能为任意一周回答四个问题。哪个条件触发，哪一层先变，什么证据足以反驳，如何将结论迁移给另一个系统。每阶段保留一份原始实验记录与一张简洁证据卡，即可支撑综合复盘。

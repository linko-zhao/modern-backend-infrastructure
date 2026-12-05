# 02A：CPU 还没满，为什么 p99 先失控？——正文内容源

## 1. 导读：从一个反常的订单查询开始

同样查询已缓存的订单，不同客户端时快时慢；CPU 总利用率仍不高。第一反应可能是加机器、提高连接数，或让缓存开启更多 I/O 线程。但请求必须依次取得资源，每个阶段有不同的所有者、容量和排队规则。**只要必经的一个局部资源没有余量，端到端尾延迟就可以失控。**

回想 01A：超时只是客户端到截止时间还没收到可接受响应，不能证明服务端没有执行（K01）。今天不讨论写入和重试算法，而是追踪正常 cache hit 的读路径，找到等待从何而来（K02）。最终要能把“CPU 不高但 p99 高”拆成三个可证伪的假设，而不是凭一张 CPU 图决定扩容。

## 2. 系统定位：等待属于哪个节点？

插图 D1（见 [图示设计](diagram-design.md)）。同步订单读路径：客户端→Envoy→Go API→Redis/Valkey，命中后返回。未命中或受控回源才访问 MySQL；MySQL 是订单状态真值，缓存仅是投影/读加速。写入事务中的 Outbox 经发布器写 Kafka，由 Worker 消费并维护投影或其他副作用，是异步链路。

缓存命令变慢会延长 Go 调用的占用时间，进而延长 Envoy 上游请求的占用时间；即使数据库没参与，入口也可能积压。若把 cache timeout 无条件当 miss，回源流量会推高 MySQL 连接等待，进一步放大入口积压。Kafka lag 表示消费进度落后，不等于某次同步请求正在等待同一个池；异步投影落后也可能改变 cache hit/数据新鲜度。后续 W03/K03 研究 Go 与数据库资源争用，W04/K04 研究超时与背压；W19、W21、W30 再迁移到隔离、配额与故障传播。

## 3. 核心机制与实现解剖

### 机制一：连接池是带所有权的有限资源，不是一张全局连接表

**约束。** 如果所有网络连接共享全局可变状态，每次事件处理都可能跨 worker 协调。Envoy 把下游连接绑定到一个 worker，并让上游连接池在 worker 内按 host、协议、优先级与连接选项等键匹配（E01、E02）。这样正常 request/response 处理留在本线程，降低协调成本；代价是空闲槽不一定能被另一个 worker 立即使用。

请求到达时需要的不是任意 TCP 连接，而是能分配这次请求的 stream 容量。HTTP/1.1 不使用 pipelining，一条上游连接同一时刻承载一个活动请求；HTTP/2 可以复用一条连接，但还受并发 stream、生命周期总 stream 数、对端 SETTINGS 和 active request breaker 限制。若可用连接没有空位，需要等待或新建连接；请求排队也必须有上限，否则延迟、内存和超时都会增长。D2 将本地池与共享 breaker 分层画出，D3 跟踪一次分配。

| 对象（Envoy v1.40.2） | 所有者 / 最重要的数据 | 为什么这样设计 |
|---|---|---|
| `ClusterManagerImpl::ThreadLocalClusterManagerImpl` | worker 本地；`host_http_conn_pool_map_` 与每 host 的池容器/键 | 避免每请求竞争全局池；不同 worker / key 的空闲资源不互换 |
| `ConnPoolImplBase` | 本地池；`ready_clients_`、`busy_clients_`（也含 draining）、`connecting_clients_`；pending owning list 与非 owning policy queue | 按可用性组织对象而非每次扫描全部连接；排队所有权与选择策略分开 |
| `ActiveClient` / HTTP `ActiveClient` | 池管理连接对象；HTTP 层拥有 `codec_client_`；`remaining_streams_`、并发限制、活动 stream 数 | 既约束连接生命周期也约束同刻复用；可用槽为二者的较小值（并发余量不小于零） |
| cluster resource manager | 同 cluster/priority 跨线程共享的资源统计、限额 | 本地池有空槽不代表全局还允许活动请求；并发计数最终一致，近边界可能有竞态 |

**正常执行。** `HttpConnPoolImplBase::newStream` 进入 `newStreamImpl`，若 ready 列表非空则选连接，调用 `attachStreamToClient`；active request breaker 允许时才扣可用容量、增加活动计数并回调 `onPoolReady`。池可以顺带预连接。没有 ready client 时先检查 pending breaker，允许才创建 pending stream，尝试建立连接。已有连接释放 stream 或新连接 ready 时，`onUpstreamReady` 按 pending policy 取候选、再尝试 attach；`onStreamClosed` 释放活动请求资源，按当前容量恢复 Ready 或结束 Draining。H1 response 完成后由 stream wrapper 推迟 attach，避免响应结束与连接关闭的竞态（E03–E06）。

**异常执行。** pending breaker 拒绝时立即走 overflow；即使 ready client 也可能因 active breaker 拒绝。连接创建受 connection breaker 限制（实现存在无连接时避免 pending 永远卡住的例外），失败/负载丢弃分支取消 pending 并回调失败，不能把所有连接上限事件视为请求拒绝。H2 对端下调 SETTINGS 时，不取消已经存在的 stream 来硬凑新上限，而是记录容量债务、限制随后分配；活动数下降后恢复余量（E04–E07）。普通 H1/H2 路径是本文范围，不把 HTTP/3 early data、协议协商或重试当作相同状态机。

**取舍和验证。** H1 理想槽容量约为连接槽数 / 占用时长，增加连接或使用 H2 能减少入口池等待，却可能提早把负载压到 Go/cache 或数据库。查同 cluster、priority、host/worker 可得的信号：`upstream_rq_pending_active`、`upstream_rq_active`、`upstream_cx_active`；active/pending overflow 是计数器增量，access log 的响应 flags（UO）、响应码及耗时配合判断。一个 pending gauge 不直接等于等待时长；统计聚合可能掩盖局部 worker。E08 所读测试的断言说明 v1.40.2 active overflow 默认不再混记到 pending overflow 的分支；旧版也有该 runtime flag，不能把版本号当运行配置（E09）。

### 机制二：并行网络读写，不等于并行修改数据库状态

**约束。** 普通命令共享数据集、事务和命令可见性边界。完全并行执行需要明确冲突、原子性和同步策略；只把网络读、解析与回写抽离，可以提高 I/O 容量而保留普通命令的主线程执行语义。两种实现都采用这种分离，却通过不同任务与所有权协议实现，不能用同一组符号代替。D4、D5 分开讲。

#### Redis 8.12.1：客户端的运行所有权在 I/O 线程和主线程间交接

| 对象 | 职责和状态 |
|---|---|
| `client` | `conn`、`querybuf`、`qb_pos`、`argv`、`pending_cmds`、`current_pending_cmd` 保存连接、输入和解析进度；`tid` 是分配的线程，`running_tid` 是当前处理者；`io_flags` 标记读写及 pending 状态 |
| `IOThread` | `el`、本线程 clients、等待交接列表及 processing list；通知器、mutex 协调批量交接 |
| 主线程 | 普通命令执行与业务数据集；既能处理不适合移交的客户端，也能处理 worker 返回的客户端 |

I/O 线程读数据，`processInputBuffer` 可以提前解析若干命令；遇到可执行命令时设置 `CLIENT_IO_PENDING_COMMAND` 并调用 `enqueuePendingClientsToMainThread`：先禁用该客户端 I/O 读写、从本地客户端列表移除，后追加待返回列表。批量发送通过锁、list join 和通知器移交。主线程在 `processClientsFromIOThread` 接收、校验禁用状态、更新 `running_tid`，把命令待执行标志转入主线程语义，调用 `processPendingCommandAndInputBuffer`→`processCommandAndResetClient`→`processCommand`，最终普通命令主体由 `call` 调用 `c->cmd->proc(c)`。之后响应可交回 I/O 线程处理；按客户端类型/状态，一些客户端必须留在主线程。协议不完整需要等输入，错误/关闭可走清理，不能在两线程同时读写 client；阻塞、pubsub 等条件须按实际筛选逻辑处理（RE01–RE06）。

#### Valkey 9.2.1：共享 I/O 任务队列与完成队列

| 对象 | 职责和状态 |
|---|---|
| `client` | 连接、查询缓冲、命令状态及 `io_read_state` / `io_write_state`（IDLE、PENDING_IO、COMPLETED_IO）区分访问阶段 |
| `io_shared_inbox`、`io_shared_outbox` | 按 job priority 的 SPMC 任务队列与 MPSC 结果队列；`io_private_inbox` 为指定线程任务 |
| 主线程 | 选择 offload、消费完成消息、调度普通命令和继续传输；回调与 batch 都不是普通命令多线程执行 |

`trySendReadToIOThreads` 检查 active I/O threads、client eligibility 与读写状态，设置 PENDING_IO，延迟 transport 状态更新，将读 job 投递给共享 inbox。worker 的 `ioThreadReadQueryFromClient` 读、按标志解析并准备命令，设置 COMPLETED_IO，经 `sendToMainThread` 发回结果。主线程 `handleReadJobs`→`processClientIOReadsDone` 转回 IDLE，处理读取/解析结果，把完整命令交入 batch（或立即调用 `processPendingCommandAndInputBuffer`）；`processClientsCommandsBatch` 以及其后待处理输入均在主线程路径推进。普通命令在 `call` 内执行 `c->cmd->proc(c)`。不适合 offload 或 inbox 满时恢复状态并走主线程读取；已有 I/O 在途则不能重复读取；残缺包继续等数据，读取/解析错误及关闭分支不会冒充已完成命令；outbox 满时 worker 可暂存结果再发送（V01–V06）。

**异常与反例。** 一个耗时较长的普通命令形成主执行路径 head-of-line delay。其他客户端的命令即使完成解析也要等；随后 Go 请求与 Envoy stream 更久才释放。BLPOP 等没有可用元素时注册阻塞条件并让出主线程，等待时间不能等价于占用主线程执行时间；脚本也存在超时保护/让出事件处理等特殊路径，不是“任何命令从进入到返回都完全禁止处理其他事件”。背景任务、复制、持久化也不能被普通命令串行模型概括。慢命令与等待型阻塞、网络 RTT、主线程外调度延迟需要分别识别（RE06–RE08）。

**固定版本差异。** Redis 8.10.0/8.12.1 `io-threads` 默认 1、启动时固定；后者增加默认 all 的 `io-threads-client-types` 筛选（需要 I/O workers 真正存在、还受客户端资格约束）；TLS 且超过 1024 连接的握手修复是特定条件，不推导普遍吞吐收益。Valkey 8.1.0 默认 1 且 immutable，9.2.1 默认 1 且可配置更新，具有 `updateIOThreads` 路径；9.2.1 修复缩减线程时的重复 unlock（PR #5366），9.1 引入 active time 指标。选静态启动做 A/B，避免动态缩减/唤醒成为额外变量（RE09、V07）。

**取舍和验证。** 加 I/O 线程只改善 I/O 等待所在的瓶颈，交接、锁/队列、唤醒、cache line 竞争也有成本；可能将压力移到串行执行。查端到端 cache RTT、每线程 CPU、INFO CPU / COMMANDSTATS 的区间增量、SLOWLOG、Valkey active time。SLOWLOG 计量命令执行范围内的耗时，而非从客户端发出到收到回复，也不是纯 CPU 时间；命令可能还未进入计时区间就等待很久。普通命令队列不能用 `blocked_clients` 替代；Valkey active time 不是 CPU busy-wait 时间也不是普通命令队列长度。若慢日志未增加，这并不能排除等待（RE07、V08）。

### 机制三：排队、余量与尾分位——把前两种实现连接起来

**推导。** 请求必须先获得槽，再完成 I/O，再执行普通命令，最后返回；每层的到达率与释放率决定积压。先看理想均匀到达：单条 I/O 道服务 4ms，容量是 250/s；执行道每个命令 2ms，容量是 500/s。若送达 500/s，在一个 I/O 道上每 2ms 到一个、每 4ms 才走一个，积压不断上升。若四条 I/O 道释放了该限制，执行道在 500/s 恰好无长期余量；第 12 个命令花 40ms，增加 38ms 服务时间，后续命令从此延后，直到停止发压后排空（D6，L1）。不需要 CPU 总量满才能形成排队。

假设机器八逻辑核、一个独占核 100% 忙且其他核空闲，按总逻辑核归一的理想 CPU 是 12.5%。现实中 worker 偏斜、CPU affinity、容器 quota/throttling、调度、锁和网络等待会使局部服务率继续下降。不能从模拟的毫秒和槽数求真实 CPU 使用率。稳定、同一边界、口径一致的系统可以用 Little 定律 L=λW 分析长期平均在途/平均等待；本课有限发压、有拒绝及超时，不能从瞬时峰值或长期均值反推 p99。

**反证。** 如果提高连接数解除了第一道等待，但 cache 变慢、成功率未恢复，瓶颈可能已转移。若增加 I/O 道但执行峰值及尾延迟不变，加线程不能解决串行慢命令。还可能出现成功 p99 降低、失败数反而增加：慢请求被排除出分母。后端应以业务成功、超时、拒绝、吞吐和延迟联合判定，不为一条漂亮曲线牺牲实际结果。

## 4. 机制工作台：先预测，再验证

沿用原 L1 模型和参数（[精确规格及回归表](validation.md)）。提示：槽占用含所有下游等待及返回；峰值不是首个积压位置；超时不会立即取消模型内部工作。先选择首个等待位置和改动结果，随后步进至 request-13，再完成并对照；显示已到达、成功、超时、拒绝、未终结、成功 p99 样本数与各队列峰值。保留高级全请求表、自由参数、暂存/比较与复位。

1. 先把 A 调到 200/s，确认 8 槽没有等待；只改 1 槽成 B，观察首次 pool pending、最终拒绝与超时。
2. C（500/s、32 槽、1 道 I/O）只改 I/O 为 4；等待消失。不能直接用 A→B 默认预设证明槽因果，因为速率也变了。
3. D（四道 I/O、#12 慢命令）预测 request-13 的执行等待。先比较 D→D/无慢，再 D→D/I/O=2；前者改变尾延迟，后者在此模型不改变执行瓶颈。
4. 反例 B→B/慢命令：p99 59→27ms，却从 73 个失败变 89 个，不能称为优化。

## 5. 工程验证与设计取舍

| 假设 | 首选证据（真实系统待复现） | 反证及改动 |
|---|---|---|
| 本地连接池/stream 先限流 | Envoy pending gauge/overflow + upstream active、cx、flags 与 Go/cache RTT | 下游 RTT 未变而降低池等待；H2/增槽单变量，监控下游在途 |
| I/O 接收/处理饱和 | 同窗口 RTT、I/O worker CPU/Valkey active time 与命令耗时 | 静态启动、只改线程参数；若命令耗时及执行等待主导，拒绝单纯加线程 |
| 普通命令主线程受阻 | SLOWLOG、命令类别统计增量、主线程 CPU/调度与隔离 PING 对照 | 移除受控慢命令；拆分批量要重新确认原子性、热点与业务语义 |

#7 细化可运行的证据方案；现有 W01 labs 不是 02B cache-read 服务，不假装已有 GET/cache 接口。建议固定版本、镜像 digest、worker/CPU quota、连接与 payload/key 分布、命中率、deadline；预热 10s、测量 30s、排空，重复至少 2 次。保持 open-loop 计划发压，记录实际到达与客户端调度落后；按基线容量阶梯 50/80/100/120% 独立测量，静态启动对照；补充隔离环境的有限 Lua/PING 探针（闭环只说明干扰窗口）。按请求 ID 对账响应及 MySQL 真值、回源数，确认读实验不发生业务写入，恢复配置与数据。未执行时只标为待验证。

## 6. 独立讲义入口

[完整讲义](handout.md) 初始收起；单独阅读亦可掌握问题、两种产品内部架构、排队与反例。正文不依赖打开讲义或源码。

## 7. 理解验收：口述比背符号更重要

**机制复述**：不看图，说出 H1/H2 从 ready→attach 或 pending→ready 的差别，为什么全机有闲置连接也可能等待？
<details><summary>参考答案</summary>

worker 本地池与匹配 key 限定可分配范围；H1 同时一个请求、H2 取 stream 余量而非 TCP 数；active breaker 仍需单独允许。没有可用槽走 pending 与连接建立，满则拒绝；stream 结束才可能恢复容量。E01–E08。

</details>

**预测反例**：C 从 I/O=1 加到 4、D 从 I/O=2 加到 4，哪种更可能改善？若成功 p99 降了、timeout/reject 变多，能否判为改善？
<details><summary>参考答案</summary>

C 的 I/O=1 是首个限制，可通过提高 I/O 并行缓解；D 主线程的额外执行时间仍在，D/I/O=2 和 D/I/O=4 完全相同。B 慢命令反例显示成功分母变化，必须联合失败、吞吐及业务真值；见 L1 回归表。

</details>

**证据选择**：Envoy pending 上升、CPU 25%、缓存 RTT 上升、SLOWLOG 正常，先查什么？Valkey `blocked_clients` 是否足以证明普通命令积压？
<details><summary>参考答案</summary>

先对齐请求与时间窗口、每 worker/cluster 池资源、cache RTT 的读/写/等待与主线程/I/O 指标；SLOWLOG 不覆盖执行前等待，也不是纯 CPU；用单变量探针和 counter 增量反证。blocked_clients 是等待条件的客户端，不能证明这种排队。

</details>

**跨组件迁移**：缓存超时后允许直接回源并提高 H2 stream 上限，会怎样？Kafka lag 又能证明什么？
<details><summary>参考答案</summary>

超时不是 miss（K01），提高入口槽可能让更多 Go goroutine 同时回源、推高 MySQL 资源争用（K03）并延长占用时间；需要辨识失败、限制回源并发（K04）和确认 MySQL 真值。Kafka lag 是异步进度信号，可能影响投影新鲜度，不能替代同步连接池证据。W03、W04、W19、W21、W30 回访。

</details>

完成自检：①能定位首个瓶颈与所有权；②完成三组单变量并解释失败分母；③提出真实观测及能推翻自己结论的对照。保留反证文本、实测引用/run_id（缺失写“未复现”）和 Markdown 导出。仅模型验证与源码阅读不能勾选真实实验完成。

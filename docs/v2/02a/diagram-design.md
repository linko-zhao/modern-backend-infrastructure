# 图示设计：每张图回答一个问题

静态首帧即完整可读，不依赖操作。此处 Mermaid 为关系设计稿；#8 转成符合 design.md 的内嵌 SVG/结构化 HTML，文字、分支和图例为必保内容，不引入 Mermaid 在线运行时。尺寸过窄可重排为上下流；不得仅靠颜色区分状态。D1 服从统一系统节点模型，D2–D5 是源码确认的简化路径（省略早期数据、异常协议细节和后台任务），D6 明确 L1 教学抽象。

## D1 谁在等待、谁是真值？（K01→K02）

```mermaid
flowchart TD
  C[客户端] -->|同步请求 / deadline| E[Envoy]
  E -->|上游 stream| G[Go API]
  G -->|缓存读| R[Redis / Valkey]
  R -->|命中时返回| G
  G -->|未命中 / 受控回源；非本次模型| M[MySQL 订单真值]
  M -->|同事务写入| O[Outbox]
  O -.->|发布器| K[Kafka]
  K -.->|异步消费| W[Worker]
  W -.->|投影维护| R
```

图例：实线同步路径（MySQL→Outbox 标注同事务写路径，非读调用）；虚线异步。突出 C/E/G/R 本课参与节点，M/O/K/W 降低视觉权重而非删除。注释：R 受阻→G 请求存活→E stream 占用→C 超时；超时不等于 miss；Kafka lag 不等于同步等待。回访 K03/K04。

## D2 为什么别的 worker 有空位也不一定能分配？（E01–E03、E06）

```mermaid
flowchart TD
  A[下游连接 A] -->|生命周期绑定| W1[worker 1]
  B[下游连接 B] -->|生命周期绑定| W2[worker 2]
  W1 --> P1[host + pool key 的本地池]
  W2 --> P2[相同 host/key 的另一份本地池]
  P1 --> H1[HTTP/1.1 连接 x：1 槽，已占]
  P1 --> H2[HTTP/2 连接 y：stream 余量 = 0]
  P2 --> IDLE[另一连接：有余量]
  P1 -.->|检查| CB[cluster / priority 共用 breaker]
  P2 -.->|检查| CB
```

H1/H2 是对照示意，不表示每个普通池同时拥有两种协议；#8 可用并排对比，避免歧义。画连接框内的 stream：H1 一占用；H2 例 3/3 已占（示意，不是真实默认值）。强调 lifespan 限制与 concurrency 限制的最小值。worker 间不画借槽箭头，breaker 单独显示共享资源；池归属不等于 breaker per-worker。

## D3 一次请求何时 ready、pending 或被拒绝？（E03–E08）

```mermaid
flowchart TD
  N[newStreamImpl] --> Q{有 ready client?}
  Q -->|是| A[attachStreamToClient]
  Q -->|否| P{pending breaker 允许?}
  P -->|否| F[Overflow / pending]
  P -->|是| W[创建 pending stream / 尝试连接]
  W -->|连接创建失败或 load shed| X[取消 pending / failure]
  W -->|连接建立或 stream 释放| O[onUpstreamReady]
  O --> A
  A --> B{active breaker 允许?}
  B -->|否| J[Overflow / active]
  B -->|是| R[扣容量 / onPoolReady / active request]
  R --> S[onStreamClosed]
  S -->|可再用且有 pending| O
  S -->|可再用且无 pending| ID[保留 Ready]
  S -->|draining 且无活动| Z[关闭连接]
```

右侧简明状态：Connecting→Ready→Busy→Ready；Busy/Ready 可进入 Draining；H2 SETTINGS 改变余量（capacity debt），H1 完成后延后复用。W 可在没有新连接时保持 pending；connection breaker denial 不是必然 request reject；图未画 preconnect、early data、取消与其他协议全部路径，不作为完整 Envoy 状态机。D3 只画正常 H1/H2 请求；active overflow 与 pending overflow 的 flag 差异标在 J，不用颜色代替文字。

## D4 Redis：谁拥有 client 的运行权限？（RE01–RE06）

```mermaid
flowchart TD
  I[IOThread：读 / processInputBuffer] -->|完整待执行命令| P[CLIENT_IO_PENDING_COMMAND]
  P -->|禁用读写 / 摘除本地 list| H[enqueuePendingClientsToMainThread]
  H -->|mutex + list join + notifier| M[主线程 processClientsFromIOThread]
  M -->|running_tid = main| C[processPendingCommandAndInputBuffer]
  C --> R[processCommandAndResetClient / call]
  R --> E[普通命令 / 数据集]
  E -->|响应交接，资格判断| I
  M -->|错误或必须留 main| F[主线程处理或清理]
```

用虚线框标 thread 所有权，交接箭头上标记禁用读写与当前 owner 变化。client 的解析队列不是整个数据库统一命令队列；残缺命令继续接收。只读符号附证据 ID，源码默认折叠。

## D5 Valkey：为什么 offload 不等于执行并行？（V01–V06）

```mermaid
flowchart TD
  M[main: trySendReadToIOThreads] -->|资格 / PENDING_IO| Q[SPMC inbox]
  Q --> W1[worker A: read / parse]
  Q --> W2[worker B: read / parse]
  W1 -->|COMPLETED_IO| O[MPSC outbox]
  W2 -->|COMPLETED_IO| O
  O --> H[main: handleReadJobs]
  H -->|processClientIOReadsDone / IDLE| B[batch 或立即处理]
  B --> C[main: 普通命令 call]
  C --> T[数据集 / 回写调度]
  M -->|不适用或 inbox 满| F[main 直接读]
  H -->|读取/解析错误或未完整| X[清理或继续等待]
```

展示 read/write 状态不同步于命令是否执行完成；私有 inbox 和 priority 队列以注释补充；已有 pending 时不重复读，outbox 满可暂存结果。不要用 Redis 的 tid 归属队列替代 Valkey 的 job protocol。箭头按源码确定的方向。

## D6 为什么加槽或 I/O 后会转移瓶颈？（L1）

```mermaid
flowchart LR
  A[均匀到达] --> P[池等候 / cap 24]
  P -->|取得槽| I[网络等候 / I/O 道 4ms]
  I --> X[执行等候 / 单道 2ms]
  X --> R[返回 1ms]
  R -->|释放槽| P
```

每阶段画“等待队列”和“正在服务”两个对象；pool 溢出独立出口（拒绝），客户端 deadline 是覆盖全链的观测轴，不是回收槽动作。返回释放的是池槽，不是请求循环重试。D 的时间条：#12 实际增加 38ms；#13 执行等候 38ms，端到端 45ms。默认 D 执行等待峰值 19；不是生产实测。追加 A@200→B、C→C/I/O=4、D→D/无慢三组单变量对照；详细统计取自 validation.md。阅读态显示固定首帧和图例，交互态只高亮当前模型快照；不能预读未来状态。

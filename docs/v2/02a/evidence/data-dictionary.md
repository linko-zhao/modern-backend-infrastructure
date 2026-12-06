# 指标、记录与 #8 导入契约

来源：固定版 [实现证据](../source-evidence.md) E01–E09、RE01–RE09、V01–V08；[Envoy v1.40.2 cluster stats](https://www.envoyproxy.io/docs/envoy/v1.40.2/configuration/upstream/cluster_manager/cluster_stats)、[Redis SLOWLOG GET](https://redis.io/docs/latest/commands/slowlog-get/)、[Valkey INFO](https://valkey.io/commands/info/)（动态文档只用于语义；版本字段核对固定源码）。未实际采到的值保持 null/未取得；不以 0 替代。

## 1. 来源与 manifest

同一份来源记录关联 source_id / evidence_id，维度分开标记：

| 字段 | 类型、含义和验证 |
|---|---|
| level | L1/L2/L3，学习动作，不是证据可信度。L2 离线分析来自真实 L3 的固定记录，不等于学员执行 L3 |
| kind | model / isolated_real_probe / full_chain_run / public_case / pending；探针绝非 full_chain_run |
| status | simulated / not_obtained / attempted / observed / author_reported / incomplete / failed；observed 只是运行记录产生，不证明假设成立；author_reported 是有出处的公开作者报告，不是独立认证 |
| evidence_id / run_id / group_id | evidence_id 稳定课内引用；实际每轮 run_id 唯一；配对 group_id 与 repeat；公开案例若没有 run_id 说明未提供；L1 只用 model/scenario ID |
| source_commit / source_url / run_origin | 课程仓库触发 commit、真实运行原始路径（local/CI/公开链接）与时间；上游研究 commit 单列，不从镜像 tag 反推构建 SHA |
| expected_version / actual_version / registry_digest / image_id | 期望与实际版本、镜像 repo digest（可能多架构 manifest）与实际本地构建 ID、平台；未知明确缺口 |
| environment / resource_limits / actual_resource_limits | OS、CPU/核数、内存、拓扑、资源配额/实际 inspect，容器与主机区分；镜像漂移使对照不可比 |
| profile / config | 期望及实际采集配置，含 Envoy worker/协议、budget、timeout、自动重试、Redis/Valkey io-threads 和开关、client pool；探针仅真实实例相应字段 |
| protocol / workload | open-loop 或 closed-loop，payload、输入、种子、频率/并发、deadline、注入时间、预热/测量/排空、重复、单位；不得跨模型对比 |
| started_at_utc / ended_at_utc / clock | UTC 来源；每个进程单调相对或 monotonic ns 用于自身耗时；跨进程仅粗略对齐 |
| files_sha256 / raw_record_paths | 运行结束生成的文件哈希以及仓库固定 commit/CI artifact；只表示字节匹配，不证明原始内容真实或签名 |
| cleanup / business_check | 清理尝试、实际验证是否仍存在、复位、对账、未完成；probe 的空数据集检查不是 MySQL 对账 |
| checks | parse（能解析）、provenance（字段/哈希/真实出处可核验程度）、mechanism（支持/反驳/不确定）、scope（探针/全链路），互不替代 |

Probe 的实际格式 `mbi-02a-probe/v1`：详见 [probe.py](probe.py)。`manifest.json`、`summary.json` 以及每轮 `r{repeat}-{phase}.json`（phase∈baseline/slow/recovery）同目录；文件名只用固定相对 basename，不能从导入值读取任意本地路径。原始 manifest 包含 `github_run_id` / `github_run_attempt`（非 CI 为 null）、实际 `image.Id, RepoDigests, Architecture, Os`、`server.redis_version, redis_git_sha1`（发行构建可能为零/未知，不等于 source commit）、`config`、容器绑定与资源、`files_sha256`、`cleanup`。若执行失败，仅保留 manifest/已取得记录和 error，不生成假 summary。输出记录带校验但不作为证明实时运行的安全认证。

## 2. 完整链路的请求级数据（待 W02B 实作）

每轮以测量窗口计划 cohort 为准（预热单列），计划请求行不论是否发送都存在；每请求唯一 ID，关联 env/run 和是否有响应、业务对账。

| 字段 | 类型 / 单位 | 来源 / 阶段 / 缺失 |
|---|---|---|
| seq, request_id, order_id, planned_offset_ns | int/string/int；ns | 发压器计划表，固定 seed；计划发送时刻 |
| actual_send_ns, client_deadline_ns, receive_ns | int/ns nullable | 同一客户端单调时钟；未发或无 response 时 null；deadline 相对发送 |
| dispatch_lag_ms | float/ms | (actual_send-planned)/1e6；漏发不可计算 |
| status_code, response_flags, reply_version, reply_hash | int/string nullable | HTTP response/Envoy 日志与业务响应；未知不假填 |
| outcome | enum | missed / success / timeout / rejected / other_error / unsettled，互斥，见下 |
| late_response, terminal_seen | bool/null | deadline 后响应、排空时终态观测；超时后服务是否继续未知；不能改回 success |
| cache_outcome, cache_rtt_ms, cache_pool_wait_ms, fallback | enum/float(ms)/bool nullable | Go 观测；独立 cache 调用区间、池获取等待与回源，timeout≠miss，缺失未知 |
| business_match / mismatch_reason | bool/null/string | 返回值、order_id、aggregate_version 对应预置真值；不把未观测的订单写终态判成功 |

分桶优先规则：未发为 missed，不计实发分母；实发且按时收到合法业务响应（正确 payload/version 且 HTTP 成功）为 success；截止未取得完整响应（含迟到/未知）为 timeout；截止前收到可关联、证据支持的资源溢出拒绝为 rejected（HTTP 503 单独并不充分，未能确认归 other_error）；其余已结算错误为 other_error；采样点未到 deadline 且未终结为 unsettled。无观测结论缺失需标记，不能把未知当 success。到达截止后迟到响应保留原始延迟但不计成功样本。

每轮计划数 = sent + missed；sent = success + timeout + rejected + other_error + unsettled。最终完整排空客户端结束态 unsettled=0；若观测提前终止标部分。失败数（已结算）= timeout+rejected+other_error；失败率 denominator=sent，unsettled 单列、部分不和完整轮直接比较。success rate=success/sent；若 sent=0 为 null；计划送达率=sent/planned。成功耗时=(receive-send)/1e6，排序后的第 ceil(n×q) 项（q=.95/.99），n=0 为 null。成功吞吐（测量 cohort success/30s）与响应完成时间窗 throughput 分开（前者包括测量窗口发送且随后按时结束者）；设定到达率 ≠ 实际送达率 ≠ 成功吞吐。报告 n、窗口及全部失败。重复轮次分别报，范围 min–max（不把轮次分位平均当合并样本 p99）。

## 3. 组件采样字典（真实链路待采）

每条记录：run_id、来源组件、实例/cluster/priority/thread（能获取才填）、scrape start/end UTC、原始文件、字段、数值、标签、类型、是否重置。样本周期建议 1s；不同采样时间/标签不合并。累计 counter 降低或进程重启则该区间 delta=null，另记 reset；无字段=null。gauge 用时间序列、同窗采到的最大值（不是真正历史峰值）；counter 用同实例连续差/实际秒数，不能把累积值当区间或把 gauge 差当 rejected。列表：

| 指标 | 类型 / 单位 | 解释与限制 |
|---|---|---|
| Envoy cluster.<name>.upstream_cx_active | gauge / 连接 | TCP 上游活跃连接，不等于 HTTP/2 stream |
| upstream_rq_active / upstream_rq_pending_active | gauge / 请求 | 活动请求 / 等待池连接的请求；聚合不能直接定位局部 worker，pending 不等于等待时长 |
| upstream_rq_active_overflow / upstream_rq_pending_overflow | counter / 事件 | active / pending breaker 拒绝（检查 v1.40.2 runtime skip_pending_overflow_count_on_active_rq 影响重复统计；不相加为全失败） |
| upstream_cx_overflow | counter / 事件 | 连接 breaker overflow；非直接业务拒绝数 |
| Envoy log DURATION/RESPONSE_CODE/RESPONSE_FLAGS、request_id | duration ms/int/string | 上游 overflow 与 UO、客户端观测联合，日志字段语义与版本确认；若无专门 pool wait 观测不声称已测内部等待 |
| Go API cache_rtt / pool_wait / fallback / hit/miss/error | 每请求 ms、事件/counter | 拟加观测（不是 W01 已有）；明确 RTT 含 cache 阶段，deadline 与错误分类 |
| Redis / Valkey INFO CPU used_cpu_user/sys（及 main_thread 适用字段） | 累计秒 | 相邻区间 delta、实际时长；进程总 CPU 与主线程/各线程区分；不可把进程总时间当单线程队列 |
| INFO commandstats cmdstat_<cmd>.calls/usec/usec_per_call | 累计次数/μs/平均μs | delta(usec)/delta(calls) 仅同版本同字段口径且 delta calls>0；usec_per_call 为累计均值，非区间 p99；非客户端 RTT |
| SLOWLOG GET entry id / unix time / duration / argv | ID / Unix 秒 / μs / array | 阈值与 max_len；记录执行范围、可能含 off-CPU，不含等待网络；秒精度不用于微秒时间关联，追加字段视版本；无需有慢日志才证明 RTT 长 |
| Valkey used_active_time_io_thread_N / used_active_time_main_thread | 累计秒 | 9.1+，固定 9.2.1；delta/窗口，线程存在与重置须核对。活跃时间不等于纯 CPU 或命令队列长度 |
| OS 线程 CPU / cgroup cpu.stat throttled_usec 等 | CPU time 秒 / 累计 μs（Linux cgroup v2） | 用 delta 与 window；quota/cpuset 有效核数另列；单核忙可与低全机 CPU 并存，不以整个机器占比反推 |
| cache blocked_clients | gauge / 客户端 | 等条件/阻塞客户端，不是普通命令队列 |
| MySQL biz snapshot hash / orders count / outbox count | hash/int | 独立查询、限定测试数据与时间点；对账一致才可称业务通过 |

## 4. 隔离闭环探针字典（实际数据以运行记录为准）

每轮独立开始时间 UTC、`observation_elapsed_ms`（包含最后响应及间隔，可能略超 6000ms），phase/repeat、`pings[]`：index、start_ms/end_ms（同一轮 monotonic 相对毫秒）、elapsed_ms=end-start、result=ok/timeout/error/wrong_reply。没有恒定计划到达表、HTTP 拒绝、订单 ID、真实池/执行队列；这些指标不适用，禁止记为 0 值的完整链路数据。timeout 发生停止连接轮，未知最终耗时不算成功。p95/p99/max 仅 ok 样本，成功个数/attempts 为探针响应率。样本数变少只是闭环观察。baseline/recovery 无注入，injection=null；slow 是 EVAL 客户端 start/end/elapsed/reply/result，客户端窗口不是服务器执行区间。

`overlap_count` = PING 成功记录 RTT 区间与 EVAL 客户端 RTT 区间相交的数，`overlap_max_ms` = 其最大 RTT 或 null；只支持观察重叠，不证明严格 CPU/因果。EVAL SLOWLOG 取 argv[0]=EVAL 的对应 entry duration（μs），同轮独立 reset；版本额外列保存原值。不用所有日志求完整命令延迟分布。原始 `before/after` 是 INFO CPU、COMMANDSTATS、stats；元数据为字串，保留原值而不是猜测字段类型；采样范围为前后快照不是每秒级时间序列。before_dbsize/after_dbsize（int）和 EVAL 回复是探针不变量。记录 `complete` 与失效原因。汇总 per-condition 比较可列 n、p99、max、overlap、timeout 及 EVAL us，不跨 L1 或 full-chain 比较。

## 5. 展示 / 导入行为 (#8)

- L1 工作台显示模型数据、可修改/播放；与 L2/L3 证据对象分开存储，任何 L1 参数、reset、播放不会修改或重新计算真实 JSON。
- L2 列原始证据 ID、来源环境及运行日期，摘要可离线读取，先给诊断问题后逐证揭示/展开；真实数据无编辑/动画“重新运行”按钮；无数据则明确 L2 未取得。
- L3 显示独立探针运行/未运行状态及完整链路待复现，不把固定 CI 结果说成 learner 已执行。允许按需导出/引用运行 ID；手填不认证，导入提供原始来源/manifest/hash 和局限。可解析、元数据及 hash 检查、实际来源核验、机制判据独立显示，任何未知标缺失。
- 不要求本轮实现 import UI。未来若提供 import，仅接受限制大小的本地 JSON，拒绝未知 schema/错误类型/非有限数组值、缺少关键字段；不能根据文件/HTML 文本执行代码，不能让不可信输入创建外链或路径读取。原始证据及说明使用 textContent/转义，若仅摘要必须展示实际来源和缺失。

# 01B 工程依据与反证

2026-12-24 UTC 在 Linux x86_64 核读。依据 [EN1、GO1、MY1–3](../../../research-sources.md) 和[统一订单系统](../../../curriculum-spec.md#统一业务实验)，工程基线 `3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd`。下文为一手文档、固定版本源码和测试断言的阅读记录。未执行上游测试。案例预测、测试源码和配置均不计 L2/L3，实际版本、镜像标识、采样与结果单看本课实验记录。

## 固定版本和复核方法

对下列正式版本运行 `git ls-remote https://github.com/<项目>.git 'refs/tags/<标签>*'`。逐份读取下文链接对应的 raw 文件，另用提交号重取表中样本，`cmp` 与标签版逐字节相等（退出 0）。文件按同名末段保存，两个 proto 分别为 old.proto、new.proto。MySQL 手册按 9.7 分支和上述访问日期核读。

|项目和标签|远端引用|比对样本|
|---|---|---|
|envoyproxy/envoy v1.40.2|b2d89e0ae53916f28770771fbdd49c5c99c5c5a2|source/common/router/router.cc|
|envoyproxy/envoy v1.39.0|8eea3285d6bdb89f8ea34632cfe7ce1608a8f374|api/envoy/config/route/v3/route_components.proto|
|golang/go go1.27.4|7b2881024c95a11ddb86663a616340aa3a88b67f|src/database/sql/sql.go|
|go-sql-driver/mysql v1.10.1|7ca26e801d130be8be84c1e265be71784f6f70c1|transaction.go|
|mysql/mysql-server mysql-9.7.4.1|1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c|sql/transaction.cc|

[Compose](../../../labs/week-01/compose.yaml#L1-L35) 只定义单 MySQL、API 和 Envoy。入口绑定 127.0.0.1:18080，静态路由上游 STRICT_DNS 指向 api:8080。MySQL 为 [9.7 LTS 的 9.7.4.1 更新](https://dev.mysql.com/doc/relnotes/mysql/9.7/en/)（2026-11-24），[精确版本接口](https://dev.mysql.com/doc/refman/9.7/en/mysql-nutshell.html) 从 9.7.4 起可用。`run.py:142–147` 若退到 VERSION()，无法确认更新号。[Dockerfile](../../../labs/week-01/Dockerfile) 指定 Go 1.27.4-bookworm，构建时执行 go mod tidy。[go.mod](../../../labs/week-01/go.mod) 的 1.27.0 是模块所需版本，驱动依赖 v1.10.1。[驱动要求](https://github.com/go-sql-driver/mysql/blob/v1.10.1/README.md#L48-L49) Go ≥1.24、MySQL ≥5.7。要确认实际依赖仍需核服务二进制的 go version -m，不能由标签推出镜像可拉取或组合已实测通过。

## 谁结束了哪一种等待

**E1 · 请求范围。** [envoy.yaml 12–25、41–51](../../../labs/week-01/envoy.yaml#L12-L51) 显式设路由 600 ms、上游建连 250 ms，未配置重试策略。[1.39](https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto#L1373-L1384) 和 [1.40](https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto#L1414-L1425) 对 RouteAction.timeout 均规定默认 15 s、0 禁用、含重试。仅比较该字段。[超时文档](https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/faq/configuration/timeouts.rst#L129-L163) 与 [Filter::onRequestComplete、onResponseTimeout](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1370-L1457) 对应。普通 POST 未用覆盖头，处理完下游请求且仍有上游请求时，由流的 Router 过滤器通过 dispatcher 启正值总计时器。到点重置在途上游，走超时分支。[清理](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1288-L1296) 禁用并释放计时器。[默认码](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.h#L694) 为 GatewayTimeout。[onUpstreamAbort](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1591-L1633) 在尚未开始下游响应时可本地返回 504，已开始则可能重置流。不能把所有超时归为 504。

**E2 · 日志。** [字段映射](../../../labs/week-01/envoy.yaml#L26-L40) 的 flags 可见 [UT](https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/stream_info/utility.h#L81-L152)，总超时路径 details 为 [response_timeout](https://github.com/envoyproxy/envoy/blob/v1.40.2/envoy/stream_info/stream_info.h#L211)。[格式说明](https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/configuration/advanced/substitution_formatter.rst#L178-L231) 区分谁给的状态和向上游尝试几次。[duration_ms](https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/configuration/advanced/substitution_formatter.rst#L351-L355) 是请求开始至末字节送出，不能当路由定时器读数或事务耗时。[RouterTest.UpstreamTimeout](https://github.com/envoyproxy/envoy/blob/v1.40.2/test/common/router/router_test.cc#L1768-L1802) 带内部重试头，模拟收完请求后直接触发计时回调，断言超时标志、本地重置和 504。它既未跑本课配置也没有 MySQL。

**G1 · 取消。** Go 服务器的直接对端是 Envoy。[Request.Context](https://github.com/golang/go/blob/go1.27.4/src/net/http/request.go#L354-L360) 在连接关闭、HTTP/2 请求取消或处理结束时取消。[HTTP/1 读错误](https://github.com/golang/go/blob/go1.27.4/src/net/http/server.go#L799-L817) 可触发连接上下文取消。不能从入口时间戳推断应用何时见到它。[WithoutCancel](https://github.com/golang/go/blob/go1.27.4/src/context/context.go#L582-L611) 保留值、隔断取消和期限。[TestWithoutCancel](https://github.com/golang/go/blob/go1.27.4/src/context/x_test.go#L873-L889) 检查无期限、Done 和 Err 为空且原值可读。[main.go 91–101](../../../labs/week-01/main.go#L91-L101) 再给事务上下文 5 s 期限，处理函数退出释放。故障等待仍听原请求，不能假定入口超时直接杀掉 SQL。

**G2 · 事务结束权。** [BeginTx 与 beginDC](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L1864-L1933) 把连接、释放函数和驱动事务交给 Tx，另起 [awaitDone](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2212-L2228) 等事务上下文结束并尝试回滚。[ExecContext](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2514-L2523) 取该事务连接。[Commit 和 rollback](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2292-L2365) 以 done 原子转换争结束权，再协调在途操作和连接释放。提交先查上下文，可能尚未调用驱动就返回错误。取得结束权也先于驱动返回。事后 defer Rollback 无法撤销已提交结果。[TestTxCannotCommitAfterRollback](https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql_test.go#L3232-L3299) 在假驱动上交错取消和查询，核查查询未逃出事务，无法证明真实主库结果。

**D1 · 命令与确认。** [mysqlTx](https://github.com/go-sql-driver/mysql/blob/v1.10.1/transaction.go#L15-L45) 检查连接后调用 [mysqlConn.exec](https://github.com/go-sql-driver/mysql/blob/v1.10.1/connection.go#L460-L472)，写命令与读结果分别可错。连接前置错误与写后读失败不能混同。后一种可能已经提交，需追原键。Compose 第 21 行的连接 2 s、读写各 4 s 是[驱动连接级限制](https://github.com/go-sql-driver/mysql/blob/v1.10.1/README.md#L529-L540)。5 s 上下文不能保证已进入驱动 Commit 的调用准点返回。这里没有注入丢失数据库确认的开关。

## 什么能证明同一次购买已经落库

**M1 · 提交。** [9.7 COMMIT、ROLLBACK](https://dev.mysql.com/doc/refman/9.7/en/commit.html) 界定提交与撤销。会话通过状态检查后 [trans_commit](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc#L233-L248) 调用 [ha_commit_trans](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/handler.cc#L1686-L1711)，all=true 选 SESSION 范围。[trans_rollback](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc#L395-L407) 走回滚路径。两次 INSERT 成功只说明语句完成。本课只讨论同一 InnoDB 事务、无隐式提交的两次写入，不能据此断言副本、宕机恢复或外部消费状态。

**M2 · 可见性。** [9.7 一致性非锁定读](https://dev.mysql.com/doc/refman/9.7/en/innodb-consistent-read.html) 解释默认 REPEATABLE READ 同事务复用首次一致读快照，READ COMMITTED 每次取新快照，自己能看见先前写入。[ReadView::prepare](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/read/read0read.cc#L446-L469) 保存创建者、活跃事务和边界，[changes_visible](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/include/read0types.h#L163-L183) 据此判断版本。[commit.test 双会话段](https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/mysql-test/t/commit.test#L56-L81) 中另一连接提交 1000，旧事务预期不可见，结束后新事务可见。判单条件为同一主库、独立新会话、上述隔离级别、首尝试终态后且第二次写前、无其他写删。太早、太晚或旧快照均会丢失归因。

**K1 · 关联。** [main.go 57–89](../../../labs/week-01/main.go#L57-L89) 读 X-Order-Request-ID 作购买键，与运行号和第几次请求分开。摘要来自解码后的商品与数量重新编码。[schema.sql](../../../labs/week-01/schema.sql) 约束 request_id 唯一，order_id 为自增主键，事件按 event_id 唯一并约束订单与版本组合。拿到编号还可能回滚。[重复路径](../../../labs/week-01/main.go#L113-L145) 在 1062 后先确认本次回滚，再用请求上下文在事务外读原单，比对摘要。同意图返回 200 existing，异意图 409 conflict，查错则证据不足。这里的回滚不能推翻首单。

**A1 · 对照。** [main.go 151–209](../../../labs/week-01/main.go#L151-L209) 在同一 Tx 写入关联事件后才有 both_inserted。before 等到原请求取消或 2 s 后都尝试显式回滚，after 只在提交成功后等待。普通路径若提交前检查已见取消，也会尝试回滚。故障模式同时规定等待位置与结束动作，不能拿来证明取消必致回滚。commit_called 只标调用前，commit_unknown 和 [rollback_unconfirmed](../../../labs/week-01/main.go#L103-L112) 不给确定结论。[写响应](../../../labs/week-01/main.go#L51-L55) 忽略编码错误，response_write_attempt 不能确认收件。

**R1 · 复算。** [run.py 31–101](../../../labs/week-01/run.py#L31-L101) 用 curl 1.5 s 上限，HTTP 码与退出码分列。采集以 run_id 和尝试号过滤，人工还要逐行比 request_id。约 8 s 轮询窗口内见入口记录与末个 attempt_end 后取结果，只有白名单才另启 mysql 客户端。左连计数依次为去重订单数、最小编号或 0、关联事件数。query_at 在查询后记，缺字段和查询错误不可填零。该查询不能证明事件内容或孤立事件情况。[run.py 133–183](../../../labs/week-01/run.py#L133-L183) 每轮新键，第二次沿用原键，门槛检查字段存在而不检查业务数值。预期 normal、recover 首次创建，before 首轮回滚后第二次创建，after 首轮已提交后第二次查回，conflict 仅第二次数量改为 2。recover 是新键普通请求，不能验证故障切换。脚本成功退出也须复核原编号、业务意图、事件和故障确曾触发。

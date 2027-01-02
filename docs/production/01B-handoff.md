# 01A → 01B · 入口报错时，谁知道订单有没有写入？

保留 [#66 原审计](https://github.com/linko-zhao/modern-backend-infrastructure/issues/66) 的 PASS 和交接 PARTIAL。本补件供独立复核。E0 只读，[基础图](../curriculum-v3/knowledge-mapping.md) 由 `course_domain.projection(repo, electives=False)` 生成，规范摘要 `7f2b9b05b0f9e69dcc0688bc3462da919c2a40652b95d3f9f489f3da89a1f967`。T01.01 首教 K01 截止时间、取消与未知结果，以及 J1 证据与查证。T01.02 用两批尝试核对，独立重排留给 T01.03。[四项入口自测](../curriculum-v3/course-positioning.md) 与以下五项的个人作答、耗时均未知。

回到 [01A 原稿](../../content/01A/content.md)（SHA-256 `57894ed16ca9ac9f880c74c6753eeaf4da448ad751d93505e638e697387ec238`），只读第 7 行。遮住后文，画出同一 504 对应的两条线，圈出能让你改口的一个观察窗口。再查 31、51–55、69–81 行。只知道入口先放弃等待时，两案均未知。提交前取消并确认回滚，与已提交后才停止应答，都能解释症状。终态后、重发前，用相同购买键去主库独立读订单和关联待办。提前空读、最后总数和孤立取消信号都不够。

依[迁移设计](../curriculum-v3/migration.md)顺序读下面五张卡。先写预测和改判条件，再核原文。证据统一取自上游固定提交和[历史实验快照](https://github.com/linko-zhao/modern-backend-infrastructure/tree/d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b/content/01B)。本次核读源码、测试和记录，未执行上游测试、未重跑实机。每项把产出交给下一项，用相同请求场景约束结论。

## T01.V01 · 时钟从哪里起算

写一张双版本卡，逐项填起点、终点、默认值、零值和重试。对照 Envoy [v1.39.0 第 1373–1384 行](https://github.com/envoyproxy/envoy/blob/8eea3285d6bdb89f8ea34632cfe7ce1608a8f374/api/envoy/config/route/v3/route_components.proto#L1373-L1384) 和 [v1.40.2 第 1414–1425 行](https://github.com/envoyproxy/envoy/blob/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/api/envoy/config/route/v3/route_components.proto#L1414-L1425)。两版 RouteAction.timeout 这段相同，原文 “This timeout includes all retries.”。常规完整请求自收到下游流结束并处理完成起计，至上游响应完整处理，默认 15 秒，设 0 禁用该路由时限。RetryPolicy.per_try_timeout 未设时用整体预算（前者 1713–1722 行，后者 1754–1763 行）。这只比较指定字段。

快照 snippets/envoy.yaml 第 18–21 行给 order_api 配 0.6 秒，未配代理重试。普通 HTTP、无覆盖头，按请求核日志 upstream_attempts。若改为零，不能预测同一只计时器仍会在 600 毫秒触发；其他层仍可能超时。把 600 毫秒的所有者交给下一项。

## T01.N.S · 谁先停止等待

沿 v1.40.2 [router.cc](https://github.com/envoyproxy/envoy/blob/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/source/common/router/router.cc#L1370-L1457) 画边。Filter::onRequestComplete 在有在途上游、正预算、尚无该定时器时挂回调。onResponseTimeout 逐个移出在途请求，计超时，等待响应头时另记中止，再调 [UpstreamRequest::resetStream](https://github.com/envoyproxy/envoy/blob/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/source/common/router/upstream_request.cc#L538-L560)。待建池请求可取消，已收发完成可直接返回，有活动上游才调用其 resetStream。回 router.cc 1591–1624 行，经 onUpstreamTimeoutAbort → onUpstreamAbort，置标记，清理，尝试本地回复。普通默认 HTTP 且下游尚未开始响应可给 504，已经开始则可能只能重置。

标注停止等待方为代理。快照 snippets/main.go 91–101 行用 WithoutCancel 派生有 5 秒自身上限的事务上下文。请求取消能唤醒等待，不能直接裁定该事务。把“上游被重置也可能有订单”的预测带到测试中。

## T01.N.T · 什么断言能推翻推测

读同版 [router_test.cc](https://github.com/envoyproxy/envoy/blob/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/test/common/router/router_test.cc#L1768-L1803)。UpstreamTimeout 配内部 5xx 重试头，收齐后触发整体回调，期望 UpstreamRequestTimeout、LocalReset、504、shouldRetryReset 调用零次、超时计数 1。它支持整体预算耗尽的路径；本课路由根本未配重试，须另读尝试数。

反向预测“每次单次超时都会马上重置第一次流”。2538–2576 行 UpstreamPerTryTimeout 显式给 5 毫秒，触发单次回调也可得到 504，计数却是 upstream_rq_per_try_timeout。2689–2745 行启用对冲时，第一流 resetStream 预期零次，还可建第二流。交一对相反断言及配置开关。测试没有数据库，任一断言均不能证明订单不存在。

## T01.DB.S · COMMIT 命令发出后还差什么

按快照 snippets/main.go 103–112、113–115、157–197 行追写入。Go 同一事务插入 orders 和 outbox，before 等待后显式回滚并检查错误，after 先等 Commit 成功再等待。Commit 报错记录 commit_unknown。由 snippets/go.mod 所列 go-sql-driver/mysql v1.10.1 的 [Commit](https://github.com/go-sql-driver/mysql/blob/7ca26e801d130be8be84c1e265be71784f6f70c1/transaction.go#L15-L29) 跟到 [exec](https://github.com/go-sql-driver/mysql/blob/7ca26e801d130be8be84c1e265be71784f6f70c1/connection.go#L460-L473)。连接已关闭可在发命令前返回；发 COMMIT 和读返回包各能失败。若服务器已提交、确认包丢失，调用方仍可见错误。记录实际分支，勿把这一反例当作实测。

MySQL mysql-9.7.4.1 [SQLCOM_COMMIT](https://github.com/mysql/mysql-server/blob/1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c/sql/sql_parse.cc#L4345-L4354) → [trans_commit](https://github.com/mysql/mysql-server/blob/1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c/sql/transaction.cc#L233-L247) → [ha_commit_trans](https://github.com/mysql/mysql-server/blob/1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c/sql/handler.cc#L1686-L1704)。此处 all=true 取 SESSION，区分语句级 STMT。handler.cc 1807–1864 行中，实际读写且不忽略全局读锁时，提交锁获取失败会回滚；需两阶段且多个读写参与者时先 prepare，前置无错误才走 tc_log->commit，错误路径调用回滚处理。交“请求取消、提交返回、独立主读”三个独立观察点。单个返回值不证明断电持久性。

## T01.DB.T · 同一主库为何读到不同结果

遮住结果预测两次读。[commit.test](https://github.com/mysql/mysql-server/blob/1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c/mysql-test/t/commit.test#L56-L81) 的 default 在可重复读事务先读，随后修改会话隔离级别。con1 插 1000 并提交。对照 [commit.result](https://github.com/mysql/mysql-server/blob/1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c/mysql-test/r/commit.result#L39-L66)，旧事务再读无 1000，结束后新事务有 1000。测试反驳“主库任意读都足够”，没有注入 504。

再读快照 snippets/run.py 51–66、89–98 行和 evidence/observe.py 37–61 行。先取 attempt_end 与入口，再在确认终态后用独立 mysql 会话按购买键左连接查订单和待办，再发下一次。新键、无并发写删前提下，在 evidence/before.json 与 after.json 的 attempts[0] 分别核 504 和一次上游尝试。前者 rollback_ok 后 0/0，后者 commit_ok 后 1/1 且订单 5。两组运行号和键不同。把证据窗口、终态和首读交给 01B；删掉终态或提前空读就恢复未知。读历史实机原件只到 L2，订单与待办同写不证明消息送达、成交或结算。

# W01 · 01B 独立技术复审（S5 第 1 轮）

**通过。** 候选 bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9，提交 d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b。证据足以教同键串行、同一可写主库、无其他写删时的首次提交归属。提交确认丢失、并发抢键、故障切换、投影与外部副作用不在实测范围。三项 P1 的源语义均已修复，未发现新增问题。只复核现有执行证据，未另跑实验、上游测试或页面。

## 修订和回归

对比 f419619ab46e97d66034d78cd1093f8468d2a5e00e46d0fe28f46510c604afc9，仅正文 134–140 和 workbench/cases.js 的提示、控件及判断发生变动。T07 源语义通过。

- TE01、PREDICT-SKIP 原先预测非空是下一步前置条件。现 cases.js 38、72、82–86、105–115、140–142 将索引 0 标为未预测，步进只控 0–4 边界，未知有独立选项及反馈。每一步清结论和理由，回退保留预测，复位保留案例并清预测，换案清轮。正文 138 与脚本一致。
- PREDICT-INPUT 原先预测之前没有故障条件。现正文 134–136 与脚本 32–35 先交代新键、数量、单写者、读法及甲 before、乙 after 各自等待条件。预测前没有承诺等待一定触发。丙为独立删证练习。
- Node 24.22.3 在最小元素替身上调用原 mount，按三案 × 四种预测（含留空）× 三结论 × 四依据全走，共 144 次判断通过，另测空答提示、首尾越界、回退、复位。甲应判未提交并选回滚与空读，乙应判已提交并选确认与 1/1，丙只有调用前标记和过早读，判未知并选缺证。单选入口 504 全错。与 cases.json、正文 142–152、310、讲义 361 一致。此判断器只适合给定轨迹，不能验证任意日志。实际焦点、无脚本呈现等留 S7。

## 主张与实现核对（T03、T05、T06）

下列定位以正文行号和 research.md 证据号为主。末附每处链接与原件摘要。2026-12-24 UTC 的标签引用记录逐项核过，五组标签与提交样本逐字节相同。未重新联网。手册按取证时的 9.7 版本读取。

|位置与原件|实见、条件及反证|
|---|---|
|正文 5、15–40、302、373，curriculum-spec.md 35–57，knowledge-map.md 7–11，curriculum-roadmap.md 13、14、16、24、35、46、60、91|K01 无前置，重试倍数、重复发布、实例退出、缓存回源与回访周一致。图一实线从客户端经静态入口到 API 和主库，区分事务外回查与脚本新会话。虚线为未部署的读投影、未命中回主、Outbox → 发布器 → Kafka → Worker → 按版本投影。先发后记可重复，主库一条不能担保外部只消费一次。|
|E1、E2，58–96、353–355。Envoy 1.39.0 8eea3285d6bdb89f8ea34632cfe7ce1608a8f374，1.40.2 b2d89e0ae53916f28770771fbdd49c5c99c5c5a2|两版 RouteAction.timeout 字段均 15 s、0 禁用、含重试，仅比较该字段。envoy.yaml 路由 0.6 s、STRICT_DNS 到 api:8080、建连 0.25 s，无重试配置。Router 收齐且有在途请求、正预算且无定时器才启计时，清理禁用。超时回调移除、重置在途流，标 UT 和 response_timeout，未发头可本地 504，已开始可能重置。DURATION 为开始到末字节发出，客户端尝试号和上游次数独立。UpstreamTimeout 用内部头模拟，断言本地重置、超时标志及 504。图二上支是假定提交期间超时，下支为等待后回滚，不能据箭头推断跨机时序。|
|G1、G2，98–108、314、357。Go 1.27.4 7b2881024c95a11ddb86663a616340aa3a88b67f|连接关闭、HTTP/2 取消或 ServeHTTP 返回影响请求，HTTP/1 读错可调用 cancelCtx。WithoutCancel 保值、无期限与取消，TestWithoutCancel 覆盖值与空 Done、Err。main.go 93–95 新设 5 s。beginDC 将 dc、txi 与释放函数交给 Tx，ExecContext 取同连接。awaitDone 尝试回滚，Commit 先查上下文，双方 CAS 后才等在途操作、调用驱动、释放连接。假驱动 TestTxCannotCommitAfterRollback 交错取消查事务标记，未证明主库提交。|
|D1、M1，110、359。驱动 v1.10.1 7ca26e801d130be8be84c1e265be71784f6f70c1，MySQL 9.7.4.1 1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c|驱动要求 Go ≥1.24、MySQL ≥5.7，连接级 2/4/4 s 来自 Compose。mysqlTx 先验连接，再 exec 写命令、读结果。trans_commit 检查状态后 ha_commit_trans 取 SESSION，trans_rollback 调 ha_rollback_trans。调用前错或写后读错均可能，done 不证明确认。9.7 发布页 352 行为 2026-11-24 更新，手册 mysql-nutshell 531–543 明确 9.7.4 起支持四段版本，commit 手册 1110–1117 区分提交与撤销。|
|M2，同上，114–130、349|一致性读手册 837–865、ReadView::prepare 与 changes_visible 支持创建者可见、活跃版本排除及上下界。commit.test 56–81 在已建快照后改会话隔离，另一连接插入 1000 并提交，旧事务应看不到，新事务应可见。RR 复用、RC 刷新都不能纠正过早读。|
|K1、A1，46–52、156–169、343–347。main.go 27–209、schema.sql|POST /orders 校验标识与商品数量，按结构重编码取摘要。最多 8 连接。两次 Exec 先写订单取号，再写事件和版本，失败尝试回滚。正常提交后记 commit_ok 并尝试写响应，编码错误被忽略。before 无论原请求取消还是本地 2 s 到都尝试回滚，after 先见提交成功，等待后取消则不写回。1062 后须先成功回滚，再用请求上下文查原号与摘要，同载 200、异载 409、读错 503。已提交首单不受第二次回滚影响。|
|R1，120–130、187–200、316、365。run.py 31–101、133–183|curl 限 1.5 s，退出和 HTTP 分列。约 8 s 循环只按轮次与尝试号，末个结束行和入口齐才取终态，名单内才查。左连数去重订单、最小号或 0、非空事件，正文等价 SQL 已标绑定差异。首读 1/0 有两字段仍可续发，最终退出只查 orders 字段及次数、终态。异键 Y 结束可污染 X，须重新按三元组核对。双入口集中补采能补路径，事后读主只能确认当前状态。|

## 实验、反证和课型（T08、T09、T13）

正文 171–285、320–335、367–382，卡片预测、两次取证、对账和移交栏与两批报告字段相合。B1、B2 是课程实机执行，读附件属 L2，三案属 L1。个人预热、重复和复位按复现计划另验。未合并两种采集策略估算成功率，不能用各组一次的毫秒差解释性能。

1. 对读原始构建错误、Builder 与重建日志，TLS 信任链失败后仅编译阶段挂载 CA，Builder 摘要 30aaedec41984a446ad3fbe0557dcc171f518be8b1af970f6c2688aa36a725a2，API 镜像 5febb52c714dc485200060b27e97988bb430bb7869118855144cc21a96bbcc1f 两批相同。解析配置仅项目名、路径及派生资源名不同。B2 建表权限错误在发流前，清不完整卷后 0644 重建。两清单初值均为 9.7.4.1、RR、自动提交 1、只读 0、两表 0。核二进制 Go 1.27.4、驱动 v1.10.1、Envoy 1.40.2 及镜像 ID。清单逐行仅忽略尾空白。
2. 按每组原始 evidence.json、解析配置、每次响应体、API 全流和入口全流复算。B1 用跟随流过滤 JSON，B2 用批末流。两批分别 7/10、10/10 实发，curl 均退出 0。B1 五份不完整，before、conflict、recover 各跳过第二次，入口后补不能填原窗口。B2 原读在每次重发前完成，第二次均由 observe.py 的 15 s 补采得到入口和读数。所有业务上游次数均 1，四次 504 都有 UT 和 response_timeout。健康请求单列，未做独立订单预热。
3. B2 before 双写拿到 3 号后取消、显式回滚，首读空，重发创建 4。after 首读 5 号，重发回滚自身后查回 5。教师卡所列时间、摘要、读数和原报一致。冲突仅改第二次数量，409 后仍为 7 号一件。恢复新键查回 9。两批逐键验 4+5 行订单，商品、数量、意图摘要、事件后缀、版本 1、解码载荷均相合，总数与全库 4/4、5/5 一致。意图字节按正文 234 原串无换行复算。批末不能替代窗口内明细。新键与同组保键分工明确。
4. 清理对读两批执行脚本末段及 manifest 末尾，分别在 01:33:12、01:37:33 UTC 结束。各三容器、专属网络和卷均 Removed，ps、卷、网络仅表头。建议流程先查端口和归属、归档后才可删卷。新读数与终态矛盾应先查写者、读源和窗口，保留未知停发。仅切换故障头同时选择等待点与终结动作，不能推断取消致回滚。

## 范围和复核方法（T14）

工程基线 3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd 到候选仅新增 content/01B 与 docs/acceptance/01B 下教学输入，未见正式入口、旧课、实验原件、状态或调度差异。候选 ID 按 records.md 紧凑 JSON 复算。正文 45、研究 51、实验 5 处链接及配置 26 处绑定逐项打开。讲义、题解、两图及卡片无额外 Markdown 链接，正文无独立来源清单要求，来源落在末节与两篇工程记录。离线审查以保存原文为准，实际页面和交付门禁未在本席执行。

复验时在冻结提交按下表抽取对应路径重算摘要。GitHub 链接取标签下原始文件，行号含两端，手册为当日 HTML。实验按场景进入 attempts，按 run_id、request_id 和 attempt 核日志，补查按字符串序号找 supplement，B1 单独查 r1-envoy 和 r1-additional。末附逐行复算值可与仓内原件复核。完整现场流与临时构建日志在本轮只读核对，未将临时目录作为长期依赖。

## 冻结核验明细

候选文件逐项通过 Git 对象、工作区、清单三方比对。仓外试验副本与 snippets 按七件逐个对读，原件另与工程基线比较。以下及链接表摘要均为 SHA-256。

- 通过 content/01B/attachments/card.md 9772a6e1ee8be42c11c1407ceba90d21ba4af2032f17969bef3e6b3263129e51
- 通过 content/01B/attachments/cases.json 5112d63f0e8934f8387d7372ee40c38a607fa3d4e12e4656017cb053200e6e6b
- 通过 content/01B/content.md 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- 通过 content/01B/evidence/after.json c02a12f62daa707bc730634916d5d32a21ed127fe36258d16a4a42ab7b7e5c31
- 通过 content/01B/evidence/before.json 5b801d1498a20c78a8ca76c05d63b71a19279675c37a919d1f4fccb126b5b674
- 通过 content/01B/evidence/compose-resolved.yaml b318af3a7d6db20df96dac3331766ee71bb637695f77253bb0cb669f902a0594
- 通过 content/01B/evidence/conflict.json 168582e6b43b58fc1b4134ccdc85bc384ff281c27a71f4e8f6dc7506bcb9585b
- 通过 content/01B/evidence/ledger.tsv ad7c6d8937c41b16bfc79e4416aa807edf72582a5b5e6efcc7e90c2f8a525d4c
- 通过 content/01B/evidence/manifest.txt c028db7b93384e5b84af9c7db70d147ba99838ee8262aa005829ac70e3b141b6
- 通过 content/01B/evidence/normal.json 438e83dd8dba39ff5eb80837cc757b054c6bf66c2a0d94b25840d45b044bc487
- 通过 content/01B/evidence/observe.py 6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
- 通过 content/01B/evidence/recover.json 1647e8a465ae15cc96d1960f45e2dead6bde63249da9b45ee61fd7eee012f019
- 通过 content/01B/evidence/round1/r1-additional.txt 4668d1a0e4ed24e4025992d71238b05dfd712b062785e2199e6419c426eaf010
- 通过 content/01B/evidence/round1/r1-after.json b9f72f2474e12e8470e1fb7f475df2f7e5d643e2234ff4862518a029b9981045
- 通过 content/01B/evidence/round1/r1-before.json c6b4f95720f34ec91cfcbe47a5ca27fae783811aa427cb1fedfb75307f6df266
- 通过 content/01B/evidence/round1/r1-compose-resolved.yaml 8ff5abcc3256c7e7b1217acf6254c40393c234be7932996e7d15354b822fc936
- 通过 content/01B/evidence/round1/r1-conflict.json ae8df1337c11e1d7a8101543cf543c9e96a7d96ce917a7c64021b91b7fd6d001
- 通过 content/01B/evidence/round1/r1-envoy.txt b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
- 通过 content/01B/evidence/round1/r1-ledger.tsv d109edcc21e605de149bd75bdecef2ce7117dc7566b5bda3d0d59d826be179d2
- 通过 content/01B/evidence/round1/r1-manifest.txt c62fd78c4491a0c3a6defb71b368d5ebeb73da8ec8204928db5d9b6b370942aa
- 通过 content/01B/evidence/round1/r1-normal.json 44bf01c444767cd94c203c0e19834fbc4c890a0ce779b893c030bfc94a0bd3df
- 通过 content/01B/evidence/round1/r1-recover.json 2878f850dd2ce778f51c4cca531c9356bdabcfbc2cce43b85b96cd9a2356d995
- 通过 content/01B/render.json 3dae2282534a8aeec5361baac4b5140dc3cb8805661d10f51e3ff2becfd25643
- 通过 content/01B/snippets/Dockerfile a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
- 通过 content/01B/snippets/audit.sql 362217ca1a025f5de0da76bb89bc8577826c758435b957909ba9f59d9fa2bc88
- 通过 content/01B/snippets/compose.yaml 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
- 通过 content/01B/snippets/envoy.yaml 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- 通过 content/01B/snippets/go.mod 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
- 通过 content/01B/snippets/main.go a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- 通过 content/01B/snippets/run.py 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- 通过 content/01B/snippets/schema.sql 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
- 通过 content/01B/workbench/cases.css f573107630f10f0420b10e9ac89ebf6ae20728f9e610e92376baa9ee1d27ab00
- 通过 content/01B/workbench/cases.js 7a34edf65e781eccff9c57634e55e8f82c4e96f708e23b287372df376e787e3f
- 通过 docs/acceptance/01B/experiment.md 0b565cbd81ecaf61e764a5c2d45e576bc782b1541db4cfccdfaa5a17593771bd
- 通过 docs/acceptance/01B/research.md 5e4cbc70ff3d08172082e17648d3cbe850952f1ee7e2aac84ac9af78d91bdc5c
- 通过 labs/week-01/Dockerfile a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
- 通过 labs/week-01/compose.yaml 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
- 通过 labs/week-01/envoy.yaml 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- 通过 labs/week-01/go.mod 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
- 通过 labs/week-01/main.go a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- 通过 labs/week-01/run.py 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- 通过 labs/week-01/schema.sql 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b

## 逐项落点

C、R、E、A、J 依次为 content.md、research.md、experiment.md、card.md、render.json。路径按引用文件解析。目录核对其下本次冻结条目。上游按 URL 对应的标签原件打开，以全文摘要定位，行锚另验。每行均核至所列目标。

- C5 K01 诊断卡 通过 `./attachments/card.md` 9772a6e1ee8be42c11c1407ceba90d21ba4af2032f17969bef3e6b3263129e51
- C5 本课讲义 通过 `#本课讲义` 第337行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- C5 理解验收 通过 `#理解验收` 第287行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- C140 逐层取证 · 甲乙丙三案 通过 `./attachments/cases.json` 5112d63f0e8934f8387d7372ee40c38a607fa3d4e12e4656017cb053200e6e6b
- C152 参考答案 通过 `#参考答案` 第304行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- C206 B1 首次故障原报 通过 `./evidence/round1/r1-before.json` c6b4f95720f34ec91cfcbe47a5ca27fae783811aa427cb1fedfb75307f6df266
- C206 B1 入口后补日志 通过 `./evidence/round1/r1-envoy.txt` b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
- C206 B1 另开会话的复核 通过 `./evidence/round1/r1-additional.txt` 4668d1a0e4ed24e4025992d71238b05dfd712b062785e2199e6419c426eaf010
- C208 B1 提交后等待 通过 `./evidence/round1/r1-after.json` b9f72f2474e12e8470e1fb7f475df2f7e5d643e2234ff4862518a029b9981045
- C210 B1 正常 通过 `./evidence/round1/r1-normal.json` 44bf01c444767cd94c203c0e19834fbc4c890a0ce779b893c030bfc94a0bd3df
- C210 B1 异载 通过 `./evidence/round1/r1-conflict.json` ae8df1337c11e1d7a8101543cf543c9e96a7d96ce917a7c64021b91b7fd6d001
- C210 B1 恢复 通过 `./evidence/round1/r1-recover.json` 2878f850dd2ce778f51c4cca531c9356bdabcfbc2cce43b85b96cd9a2356d995
- C214 B2 采集器 通过 `./evidence/observe.py` 6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
- C216 B2 提交前 通过 `./evidence/before.json` 5b801d1498a20c78a8ca76c05d63b71a19279675c37a919d1f4fccb126b5b674
- C216 B2 提交后 通过 `./evidence/after.json` c02a12f62daa707bc730634916d5d32a21ed127fe36258d16a4a42ab7b7e5c31
- C216 B2 基线 通过 `./evidence/normal.json` 438e83dd8dba39ff5eb80837cc757b054c6bf66c2a0d94b25840d45b044bc487
- C216 B2 改数量 通过 `./evidence/conflict.json` 168582e6b43b58fc1b4134ccdc85bc384ff281c27a71f4e8f6dc7506bcb9585b
- C216 B2 恢复 通过 `./evidence/recover.json` 1647e8a465ae15cc96d1960f45e2dead6bde63249da9b45ee61fd7eee012f019
- C244 源码与证据 通过 `#源码与证据` 第375行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- C381 运行清单 通过 `./evidence/round1/r1-manifest.txt` c62fd78c4491a0c3a6defb71b368d5ebeb73da8ec8204928db5d9b6b370942aa
- C381 解析配置 通过 `./evidence/round1/r1-compose-resolved.yaml` 8ff5abcc3256c7e7b1217acf6254c40393c234be7932996e7d15354b822fc936
- C381 四单总账 通过 `./evidence/round1/r1-ledger.tsv` d109edcc21e605de149bd75bdecef2ce7117dc7566b5bda3d0d59d826be179d2
- C382 运行清单 通过 `./evidence/manifest.txt` c028db7b93384e5b84af9c7db70d147ba99838ee8262aa005829ac70e3b141b6
- C382 解析配置 通过 `./evidence/compose-resolved.yaml` b318af3a7d6db20df96dac3331766ee71bb637695f77253bb0cb669f902a0594
- C382 五单总账 通过 `./evidence/ledger.tsv` ad7c6d8937c41b16bfc79e4416aa807edf72582a5b5e6efcc7e90c2f8a525d4c
- C388 main.go 通过 `./snippets/main.go` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- C388 schema.sql 通过 `./snippets/schema.sql` 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
- C389 run.py 通过 `./snippets/run.py` 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- C389 audit.sql 通过 `./snippets/audit.sql` 362217ca1a025f5de0da76bb89bc8577826c758435b957909ba9f59d9fa2bc88
- C390 envoy.yaml 通过 `./snippets/envoy.yaml` 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- C390 compose.yaml 通过 `./snippets/compose.yaml` 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
- C390 Dockerfile 通过 `./snippets/Dockerfile` a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
- C390 go.mod 通过 `./snippets/go.mod` 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
- C396 Envoy 1.39.0 通过 `https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto#L1373-L1384` e5b3d63d771b6c928991ab7ed5cfdf99b2cd595fe9fdf83cc6468cd81b7e438b
- C396 1.40.2 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto#L1414-L1425` 204da58ba794e9c884fb9a52f1f315c353c2585bfe5ff7a5baf0d23f6775d6ec
- C396 Router 计时 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1370-L1457` ffbf8ebebd66a0079808befcc4ee6015afdff0eeeb76fcd984dca3bf50355b6e
- C396 UpstreamTimeout 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/test/common/router/router_test.cc#L1768-L1802` 9f71483a81af0eb3a3cbe6901bb2caa3cf887fe186dca8b15718e969fed951c1
- C397 请求取消 通过 `https://github.com/golang/go/blob/go1.27.4/src/net/http/request.go#L354-L360` c3257079994b4e4f74f01cef72508919983ba31f91fcf599d348e9d52cec1540
- C397 WithoutCancel 通过 `https://github.com/golang/go/blob/go1.27.4/src/context/context.go#L582-L611` 971f00ffa375b79d3f65e6da33cca3a493cc3fce091c589233abfb4283e29b7d
- C397 Tx 结束 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2292-L2365` 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0
- C398 mysqlTx 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/transaction.go#L15-L45` 43ec4944533ae998a841c2c3a3f24f8fd93e42b74547a784725aeb6be603ff7a
- C398 mysqlConn.exec 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/connection.go#L460-L472` dc9eed2dc445196caac176e8f9f89e6c602900c15e475fec432b86451f6f4bde
- C399 提交入口 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc#L233-L248` d8f9cf5582856c8407b4b11cbd42c6ebed5a0ee395d03ee1789932799e85de51
- C399 一致读手册 通过 `https://dev.mysql.com/doc/refman/9.7/en/innodb-consistent-read.html` 58d116bc8cf5f2aa745e39dbc0840bb0d1788acaf6692a966fb998793eb5a5ba
- C399 commit.test 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/mysql-test/t/commit.test#L56-L81` 640316953f73c804d7a2f9b669e2791f5a9591c26ea825019d82f691f018e9e8
- R3 EN1、GO1、MY1–3 通过 `../../../research-sources.md` f0c3d877360e19904a36fa3c940d46f676f054ca77dd4593e6433eb0cc561ff8
- R3 统一订单系统 通过 `../../../curriculum-spec.md#统一业务实验` 第35行 a2e40a213c37a71a0649cca8c183b870b87a3f5be54a3af30f5cd7306e89cce8
- R17 Compose 通过 `../../../labs/week-01/compose.yaml#L1-L35` 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
- R17 9.7 LTS 的 9.7.4.1 更新 通过 `https://dev.mysql.com/doc/relnotes/mysql/9.7/en/` ab60f71132affcb72e3af4b207a2db0182341e2f4252aedd4b038766ae4eb971
- R17 精确版本接口 通过 `https://dev.mysql.com/doc/refman/9.7/en/mysql-nutshell.html` 3991534ece9a448f066c30283a27f754c4eda406e5481dfb10453bd948821a31
- R17 Dockerfile 通过 `../../../labs/week-01/Dockerfile` a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
- R17 go.mod 通过 `../../../labs/week-01/go.mod` 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
- R17 驱动要求 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/README.md#L48-L49` 19393e3f1a9b4303cb7e64ad9163e3ea3e61d57d975f1028c0e1a7979a03f0a1
- R21 envoy.yaml 12–25、41–51 通过 `../../../labs/week-01/envoy.yaml#L12-L51` 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- R21 1.39 通过 `https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto#L1373-L1384` e5b3d63d771b6c928991ab7ed5cfdf99b2cd595fe9fdf83cc6468cd81b7e438b
- R21 1.40 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto#L1414-L1425` 204da58ba794e9c884fb9a52f1f315c353c2585bfe5ff7a5baf0d23f6775d6ec
- R21 超时文档 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/faq/configuration/timeouts.rst#L129-L163` bc1f3994f2b19ceeea07241ef5c55e80f889abe8f98e41f33a8909d0ddebe510
- R21 Filter::onRequestComplete、onResponseTimeout 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1370-L1457` ffbf8ebebd66a0079808befcc4ee6015afdff0eeeb76fcd984dca3bf50355b6e
- R21 清理 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1288-L1296` ffbf8ebebd66a0079808befcc4ee6015afdff0eeeb76fcd984dca3bf50355b6e
- R21 默认码 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.h#L694` a25036e30dc67ab0f53bcff7969653ecc1f156851c7429c74277d2a6f64f5543
- R21 onUpstreamAbort 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc#L1591-L1633` ffbf8ebebd66a0079808befcc4ee6015afdff0eeeb76fcd984dca3bf50355b6e
- R23 字段映射 通过 `../../../labs/week-01/envoy.yaml#L26-L40` 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- R23 UT 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/stream_info/utility.h#L81-L152` b797b230ee5d56d0b534b44cdec6e983f73b9757cb93355bf4c548b580297b36
- R23 response_timeout 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/envoy/stream_info/stream_info.h#L211` 686f146cfc8b1901d99eb4dde34e150db56f46116e5ef503d80aaa2cedde2d38
- R23 格式说明 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/configuration/advanced/substitution_formatter.rst#L178-L231` 3bd45d19e4138144c6a2490154a6ca73ff05ce8b15b2e6f8d18fa7906a621793
- R23 duration_ms 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/configuration/advanced/substitution_formatter.rst#L351-L355` 3bd45d19e4138144c6a2490154a6ca73ff05ce8b15b2e6f8d18fa7906a621793
- R23 RouterTest.UpstreamTimeout 通过 `https://github.com/envoyproxy/envoy/blob/v1.40.2/test/common/router/router_test.cc#L1768-L1802` 9f71483a81af0eb3a3cbe6901bb2caa3cf887fe186dca8b15718e969fed951c1
- R25 Request.Context 通过 `https://github.com/golang/go/blob/go1.27.4/src/net/http/request.go#L354-L360` c3257079994b4e4f74f01cef72508919983ba31f91fcf599d348e9d52cec1540
- R25 HTTP/1 读错误 通过 `https://github.com/golang/go/blob/go1.27.4/src/net/http/server.go#L799-L817` 10c0a1fa7cc5224c949f57b7054e025bede1a6d0662fef90473d799ee95e405b
- R25 WithoutCancel 通过 `https://github.com/golang/go/blob/go1.27.4/src/context/context.go#L582-L611` 971f00ffa375b79d3f65e6da33cca3a493cc3fce091c589233abfb4283e29b7d
- R25 TestWithoutCancel 通过 `https://github.com/golang/go/blob/go1.27.4/src/context/x_test.go#L873-L889` 9405e74c4a2a308e908d7f0b52111151d4714b276df09ce22101776d8a543455
- R25 main.go 91–101 通过 `../../../labs/week-01/main.go#L91-L101` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R27 BeginTx 与 beginDC 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L1864-L1933` 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0
- R27 awaitDone 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2212-L2228` 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0
- R27 ExecContext 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2514-L2523` 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0
- R27 Commit 和 rollback 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go#L2292-L2365` 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0
- R27 TestTxCannotCommitAfterRollback 通过 `https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql_test.go#L3232-L3299` cc370649f5e0aee8171bde3094ddaa73ede9af7e3909b0adf8813adc0a65bc68
- R29 mysqlTx 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/transaction.go#L15-L45` 43ec4944533ae998a841c2c3a3f24f8fd93e42b74547a784725aeb6be603ff7a
- R29 mysqlConn.exec 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/connection.go#L460-L472` dc9eed2dc445196caac176e8f9f89e6c602900c15e475fec432b86451f6f4bde
- R29 驱动连接级限制 通过 `https://github.com/go-sql-driver/mysql/blob/v1.10.1/README.md#L529-L540` 19393e3f1a9b4303cb7e64ad9163e3ea3e61d57d975f1028c0e1a7979a03f0a1
- R33 9.7 COMMIT、ROLLBACK 通过 `https://dev.mysql.com/doc/refman/9.7/en/commit.html` a7f2a7b9151209a1accb4b9d3926e1be0191e8cce2655a3310189208cb839898
- R33 trans_commit 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc#L233-L248` d8f9cf5582856c8407b4b11cbd42c6ebed5a0ee395d03ee1789932799e85de51
- R33 ha_commit_trans 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/handler.cc#L1686-L1711` 6fd016d861f4244595d88c4204fc6da98c4ec4e5a20e309ea95be22d420886f8
- R33 trans_rollback 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc#L395-L407` d8f9cf5582856c8407b4b11cbd42c6ebed5a0ee395d03ee1789932799e85de51
- R35 9.7 一致性非锁定读 通过 `https://dev.mysql.com/doc/refman/9.7/en/innodb-consistent-read.html` 58d116bc8cf5f2aa745e39dbc0840bb0d1788acaf6692a966fb998793eb5a5ba
- R35 ReadView::prepare 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/read/read0read.cc#L446-L469` faf3218902c11d0c92fe69656f4edde3e96ddda0c7a4817a959e302e097b24c7
- R35 changes_visible 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/include/read0types.h#L163-L183` e2f9164eb7294d694e3c57e8953f0a80aa586a50546821f077bc90d07102b57e
- R35 commit.test 双会话段 通过 `https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/mysql-test/t/commit.test#L56-L81` 640316953f73c804d7a2f9b669e2791f5a9591c26ea825019d82f691f018e9e8
- R37 main.go 57–89 通过 `../../../labs/week-01/main.go#L57-L89` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R37 schema.sql 通过 `../../../labs/week-01/schema.sql` 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
- R37 重复路径 通过 `../../../labs/week-01/main.go#L113-L145` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R39 main.go 151–209 通过 `../../../labs/week-01/main.go#L151-L209` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R39 rollback_unconfirmed 通过 `../../../labs/week-01/main.go#L103-L112` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R39 写响应 通过 `../../../labs/week-01/main.go#L51-L55` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- R41 run.py 31–101 通过 `../../../labs/week-01/run.py#L31-L101` 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- R41 run.py 133–183 通过 `../../../labs/week-01/run.py#L133-L183` 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- E5 week-01 通过 `../../../labs/week-01/` 见冻结清单
- E77 第一批原件 通过 `../../../content/01B/evidence/round1/` 见冻结清单
- E89 r1-envoy.txt 通过 `../../../content/01B/evidence/round1/r1-envoy.txt` b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
- E93 observe.py 通过 `../../../content/01B/evidence/observe.py` 6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
- E118 第二批原件 通过 `../../../content/01B/evidence/` 见冻结清单
- J5 收起 通过 `#本课讲义` 第337行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- J10 收起 通过 `#参考答案` 第304行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- J15 收起 通过 `#源码与证据` 第375行 0bac1359a752515b24829eeb1d53eddb137d5dfa9f2c64011a8dd5ac1d8e92d9
- J21 绑定 通过 `./evidence/observe.py` 6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
- J24 绑定 通过 `./snippets/main.go` a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
- J27 绑定 通过 `./snippets/run.py` 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
- J30 绑定 通过 `./snippets/schema.sql` 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
- J33 绑定 通过 `./snippets/envoy.yaml` 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
- J36 绑定 通过 `./snippets/compose.yaml` 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
- J39 绑定 通过 `./snippets/go.mod` 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
- J42 绑定 通过 `./snippets/Dockerfile` a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
- J45 绑定 通过 `./snippets/audit.sql` 362217ca1a025f5de0da76bb89bc8577826c758435b957909ba9f59d9fa2bc88
- J48 绑定 通过 `./attachments/card.md` 9772a6e1ee8be42c11c1407ceba90d21ba4af2032f17969bef3e6b3263129e51
- J51 绑定 通过 `./evidence/normal.json` 438e83dd8dba39ff5eb80837cc757b054c6bf66c2a0d94b25840d45b044bc487
- J54 绑定 通过 `./evidence/before.json` 5b801d1498a20c78a8ca76c05d63b71a19279675c37a919d1f4fccb126b5b674
- J57 绑定 通过 `./evidence/after.json` c02a12f62daa707bc730634916d5d32a21ed127fe36258d16a4a42ab7b7e5c31
- J60 绑定 通过 `./evidence/conflict.json` 168582e6b43b58fc1b4134ccdc85bc384ff281c27a71f4e8f6dc7506bcb9585b
- J63 绑定 通过 `./evidence/recover.json` 1647e8a465ae15cc96d1960f45e2dead6bde63249da9b45ee61fd7eee012f019
- J66 绑定 通过 `./evidence/round1/r1-normal.json` 44bf01c444767cd94c203c0e19834fbc4c890a0ce779b893c030bfc94a0bd3df
- J69 绑定 通过 `./evidence/round1/r1-before.json` c6b4f95720f34ec91cfcbe47a5ca27fae783811aa427cb1fedfb75307f6df266
- J72 绑定 通过 `./evidence/round1/r1-after.json` b9f72f2474e12e8470e1fb7f475df2f7e5d643e2234ff4862518a029b9981045
- J75 绑定 通过 `./evidence/round1/r1-conflict.json` ae8df1337c11e1d7a8101543cf543c9e96a7d96ce917a7c64021b91b7fd6d001
- J78 绑定 通过 `./evidence/round1/r1-recover.json` 2878f850dd2ce778f51c4cca531c9356bdabcfbc2cce43b85b96cd9a2356d995
- J83 绑定 通过 `./attachments/cases.json` 5112d63f0e8934f8387d7372ee40c38a607fa3d4e12e4656017cb053200e6e6b
- J84 绑定 通过 `./workbench/cases.js` 7a34edf65e781eccff9c57634e55e8f82c4e96f708e23b287372df376e787e3f
- J85 绑定 通过 `./workbench/cases.css` f573107630f10f0420b10e9ac89ebf6ae20728f9e610e92376baa9ee1d27ab00

## 逐次去重对账

各组以 JSON 顶层双键为准。每条依次列尝试序号、客户端起止 UTC、HTTP、入口耗时 ms、Go 阶段与内部毫秒、最终结果、独立读的来源和回执时间及三列。缺入口时改查原始入口流，未改原报。


### B1 normal · lab-52da45fcb1a14866940b6cd0b7f07d0a · req-79ce7e049e2b4b89afa030a309900469

补查 2026-12-24T01:32:31,751413343+00:00 1,1,1 2026-12-24T01:32:32,774266883+00:00 。

- 1 2026-12-24T01:31:56.125864+00:00 2026-12-24T01:31:56.171649+00:00 200 24 received@0 → both_inserted@14 → commit_called@14 → commit_ok@18 → response_write_attempt@19 → attempt_end@19 commit_ok 原读 2026-12-24T01:32:04.198130+00:00 1,1,1
- 2 2026-12-24T01:32:04.198162+00:00 2026-12-24T01:32:04.229124+00:00 200 14 received@0 → rollback_ok@7 → duplicate_read@10 → attempt_end@10 duplicate_read 原缺入口及读

### B1 before · lab-60f83e35a0fc4d378e20ed9985872656 · req-4e0104a9fae8470998eb6bec258b8259

补查 2026-12-24T01:32:32,845444487+00:00 0,0,0 2026-12-24T01:32:33,105167184+00:00 。

- 1 2026-12-24T01:32:14.398374+00:00 2026-12-24T01:32:15.073312+00:00 504 609 received@0 → both_inserted@3 → before_commit_wait@3 → request_canceled@610 → rollback_ok@623 → attempt_end@624 rollback_ok 原缺入口及读

### B1 after · lab-6a0c062696ea4ca483aa2133f2e23ebd · req-27ab5770d4994b68a38aab958fd826e1

补查 2026-12-24T01:32:42,531332663+00:00 1,4,1 2026-12-24T01:32:42,951544990+00:00 。

- 1 2026-12-24T01:32:25.824454+00:00 2026-12-24T01:32:26.452081+00:00 504 601 received@0 → both_inserted@1 → commit_called@1 → commit_ok@7 → after_commit_wait@7 → request_canceled@597 → attempt_end@597 commit_ok 原读 2026-12-24T01:32:34.006701+00:00 1,4,1
- 2 2026-12-24T01:32:34.006733+00:00 2026-12-24T01:32:34.066063+00:00 200 12 received@0 → rollback_ok@2 → duplicate_read@7 → attempt_end@7 duplicate_read 原缺入口及读

### B1 conflict · lab-2387c66e8a5b41efb7e136c1ed22e091 · req-0ce768268dcf405b8fe51aa705b87803

补查 2026-12-24T01:32:53,542423083+00:00 1,6,1 2026-12-24T01:32:53,920389151+00:00 。

- 1 2026-12-24T01:32:44.513012+00:00 2026-12-24T01:32:44.556231+00:00 200 17 received@0 → both_inserted@7 → commit_called@9 → commit_ok@13 → response_write_attempt@13 → attempt_end@13 commit_ok 原缺入口及读

### B1 recover · lab-f930dd2d0c794668958e2a53b4b85d52 · req-b23f43b6606447599fcf4ac9a7c5dd86

补查 2026-12-24T01:33:03,470646398+00:00 1,7,1 2026-12-24T01:33:03,993344514+00:00 。

- 1 2026-12-24T01:32:55.088709+00:00 2026-12-24T01:32:55.120430+00:00 200 9 received@0 → both_inserted@2 → commit_called@2 → commit_ok@7 → response_write_attempt@7 → attempt_end@7 commit_ok 原缺入口及读

B 1 入口业务码 {200: 5, 504: 2} Go 行 39 无键健康请求 5，原报缺入口 5 ，总账订单 / 事件 4 / 4

### B2 normal · lab-cf2752b9caa24e8e8ed0225082cbd8e7 · req-b880060efa44467d8641e2b14fd3e24a

- 1 2026-12-24T01:35:48.430225+00:00 2026-12-24T01:35:48.540002+00:00 200 51 received@0 → both_inserted@34 → commit_called@34 → commit_ok@44 → response_write_attempt@44 → attempt_end@45 commit_ok 原读 2026-12-24T01:35:52.419354+00:00 1,1,1
- 2 2026-12-24T01:35:52.422147+00:00 2026-12-24T01:35:52.469513+00:00 200 16 received@0 → rollback_ok@7 → duplicate_read@9 → attempt_end@9 duplicate_read 补采 2026-12-24T01:36:02.440146+00:00 1,1,1

### B2 before · lab-38074063f0834bfd99735ebc5dd88e2f · req-e53223a566ea402a8ef14b1d083d51c2

- 1 2026-12-24T01:36:09.187608+00:00 2026-12-24T01:36:09.873100+00:00 504 618 received@0 → both_inserted@6 → before_commit_wait@6 → request_canceled@610 → rollback_ok@647 → attempt_end@647 rollback_ok 原读 2026-12-24T01:36:12.261772+00:00 0,0,0
- 2 2026-12-24T01:36:12.262684+00:00 2026-12-24T01:36:12.302683+00:00 200 16 received@0 → both_inserted@6 → commit_called@7 → commit_ok@12 → response_write_attempt@13 → attempt_end@13 commit_ok 补采 2026-12-24T01:36:23.302592+00:00 1,4,1

### B2 after · lab-811c657667624cbd8093361e3fb988dc · req-1d8f2056831f49f3bf2015c45fdfb956

- 1 2026-12-24T01:36:30.509021+00:00 2026-12-24T01:36:31.167947+00:00 504 609 received@0 → both_inserted@2 → commit_called@2 → commit_ok@4 → after_commit_wait@4 → request_canceled@603 → attempt_end@603 commit_ok 原读 2026-12-24T01:36:32.594719+00:00 1,5,1
- 2 2026-12-24T01:36:32.595586+00:00 2026-12-24T01:36:32.619727+00:00 200 6 received@0 → rollback_ok@2 → duplicate_read@3 → attempt_end@3 duplicate_read 补采 2026-12-24T01:36:42.639784+00:00 1,5,1

### B2 conflict · lab-fe905addf5534467ad6663568651ad54 · req-fb530f2b20c340b282e7228cfed3eefe

- 1 2026-12-24T01:36:48.584775+00:00 2026-12-24T01:36:48.634192+00:00 200 25 received@0 → both_inserted@15 → commit_called@16 → commit_ok@21 → response_write_attempt@21 → attempt_end@21 commit_ok 原读 2026-12-24T01:36:52.701688+00:00 1,7,1
- 2 2026-12-24T01:36:52.703313+00:00 2026-12-24T01:36:52.744660+00:00 409 8 received@0 → rollback_ok@4 → conflict@5 → attempt_end@5 conflict 补采 2026-12-24T01:37:02.258276+00:00 1,7,1

### B2 recover · lab-7e7da231cd424e40b75e38cfa4178b56 · req-136343b57ef14647871d6db0639dc1f4

- 1 2026-12-24T01:37:08.039439+00:00 2026-12-24T01:37:08.230758+00:00 200 65 received@0 → both_inserted@10 → commit_called@11 → commit_ok@47 → response_write_attempt@48 → attempt_end@49 commit_ok 原读 2026-12-24T01:37:12.419951+00:00 1,9,1
- 2 2026-12-24T01:37:12.421398+00:00 2026-12-24T01:37:12.462667+00:00 200 13 received@0 → rollback_ok@8 → duplicate_read@9 → attempt_end@10 duplicate_read 补采 2026-12-24T01:37:23.013068+00:00 1,9,1

B 2 入口业务码 {200: 7, 504: 2, 409: 1} Go 行 53 无键健康请求 5，原报缺入口 5 ，总账订单 / 事件 5 / 5

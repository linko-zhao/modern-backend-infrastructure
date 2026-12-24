# W01 · 01B 技术盲审，首轮

审查对象为《订单超时后，哪一次尝试提交了事务？》，候选 `fb1abdd1669d09057b127886c8d526a3f70c363b459c41f9f019fc74e48f661d`，提交 `f419619ab46e97d66034d78cd1093f8468d2a5e00e46d0fe28f46510c604afc9`。2026-12-24 UTC 独立 AI 核读。**本轮未通过，T07 有两项 P1。** 实验结论有据，修正范围集中在引导预测。只做源码、记录和模型复核，未启动服务、重放订单、执行上游测试或验收页面。

## 需要修正的引导条件

- **P1 · PREDICT-INPUT**　正文「三份删节记录」要求从甲到乙只换故障模式、预测最早分叉。初态工作台仅给购买条件、编号和尝试号。cases.json 没有表示甲乙输入差异的字段，cases.js 的 render 到第三步才通过已发生的阶段透露条件。遮住后文时，读者只能猜案号，无法基于一个指定的输入变化作出预测。建议把甲乙的请求模式及注入位置说明放在预测前，隐藏实际命中、终态、读数和答案。丙单列为证据缺失的挑战。复验应能从零步指出固定条件和唯一改动，预测分叉阶段，揭示后对照记录，不能由取消直接推得回滚。
- **P1 · PREDICT-SKIP**　同段写「可先留空」，工作台却提示「先选预测才能步进」。render 设置禁用，move 也直接返回。三案均能复现，未作答时无法沿引导路径阅读第一层。选「未知」会被当成实质性判断。建议去掉空预测的步进门槛，反馈单列未预测。复验应从各案初始状态直接进入第一步，到第四步可核对判断，选择过预测时回退保留预测、清结论，复位保留案号且恢复空预测。依据为 lesson-spec §7 对预测条件和暂不作答的约定。

Node 24.22.3 用最小元素替身调用原 mount 及按钮事件，三案空选点击后均为 0/4，禁用值 true，已揭示项数 0。再选「未提交」逐步核对，甲回滚确认、0/0，乙提交确认、1/1、42 号，丙仅有调用前标记及早读空，结论依次为未提交、已提交和未知。三种正确理由与结论均获对应反馈。已选预测下回退与复位符合说明。无定时器。工作台只推演固定 L1，静态段落可继续读。真实键盘、布局和下载留 S7。

## 系统、图与分支

**T03、T05 通过。** 对照 curriculum-spec「统一业务实验」、路线 W01 及 knowledge-map 的 K01。图「在哪里截取证据」实线从客户端经 Envoy 到 Go，再到单主。重复查询由 API 发起，窗口查询由采集器发起。虚线读投影、未命中回主、发布器经 Kafka 到投影 Worker 符合背景约定。发布后记状态，重发可能带来重复，当前三服务没有此链。静态路由无控制面参与。K01 无前置，池等待与 W02、可见与持久与 W05 相关，W04、13、20、30 回访有据。时序图的上支是提交中超时假设，实测 after 已获提交确认才等待。图中箭头未给出跨时钟先后保证。

**T06 通过。** 逐一回读研究记录和正文折叠来源，标签均经 git ls-remote 核查。下表所指行窗逐条列在附录。GitHub 用同标签 raw 文件打开并校验行窗，23 份与先前取档字节相同。4 份 MySQL 网页与取档各仅监测脚本一行变化，正文复读相符。

|正文与讲义定位|核对路径与适用条件|
|---|---|
|E1、E2 入口停止等待|1.39.0 与 1.40.2 proto 的 timeout 均默认 15 秒、0 禁用、含重试。仅比该字段。1.40.2 timeouts 与 router.cc 的 onRequestComplete 对应收齐、仍有上游、正预算且无现有计时器。onResponseTimeout 重置在途、经 onUpstreamTimeoutAbort 到 onUpstreamAbort，清计时器，默认 GatewayTimeout，响应已开始可能重置。utility.h、stream_info.h 和格式文档确认 UT、response_timeout、上游次数与全请求毫秒。RouterTest 的内部头、模拟回调、LocalReset 和 504 断言不覆盖数据库。|
|G1、G2 连接所有权|Go 1.27.4 request.go、server.go 确认关闭与读错误取消。context.go 与 x_test.go 确认 WithoutCancel 保值、无原期限和 Done。sql.go 的 beginDC 安排 awaitDone，ExecContext 取事务连接，提交先查上下文，双方 CAS 决定结束权，再同步、调驱动、归还连接。sql_test.go 检查假驱动查询未逃出事务。|
|D1、M1 提交确认|驱动 v1.10.1 的 README、transaction.go、connection.go 对应 DSN 限时、连接前检、发命令与读结果。MySQL 9.7.4.1 发布日期、精确版本接口和事务手册相符。transaction.cc 的 trans_commit 经检查传 true，handler.cc 选 SESSION，回滚经 ha_rollback_trans。写后读错仍可能已提交，应用标未知正确。|
|M2 主库独立读|一致读文档、read0read.cc 的活跃集与 read0types.h 的创建者、边界及成员判定吻合。commit.test 在已有视图后改会话级别、另一连接提交 1000，旧事务不见，新事务可见。无其他写删、使用新键和终态后重发前的独立新会话才能按本课方法归因。|
|K1、A1 写入和重试|核对 schema.sql、main.go、Compose、Dockerfile、模块及入口。POST 校验后摘要，独立五秒上下文开启同一 Tx 写订单、事件，后者失败尝试回滚。正常提交再写响应。before 无论取消还是等待满两秒都尝试回滚，after 只有提交后才等。1062 先回滚本次，再查原号和摘要，查错仍未确认，同意图 existing，异意图 conflict。写前日志不证明收件。|
|R1 采集器及异常题|run.py 的 records 未筛购买键，混入同轮同次 Y 的结束可给 X 错配，必须重切三元组。入口与结束俱在才提取，白名单才查，首次两计数字段存在即重发，故 1/0 也过门。退出只检查 orders 等，不能替代事件对账。observe.py 只在缺入口时补查。audit.sql 为批末左连，无法补回首读。|

## 实验复核与范围

**T08、T09、T13 通过。** 本审查在离线原证上做 L2 诊断。现场两批来自隔离 L3，第一批采集不全，第二批引入额外轮询后完成五组正确性对照。个人复现与建议的额外预热、重复不计已做。两批只有健康检查作为就绪准备，无独立订单预热。不能合算采集成功率、推断性能、断电持久性或声称已注入丢提交确认。

- 解析与来源分查。逐场景比对 temp 原报、响应体、解析配置、七件摘要、版本、镜像 ID、完整入口和 API 流。脚本与日志证明 B1 编译遇证书失败，临时 Builder 挂载信任链后镜像与 B2 同号。B2 初始化读权限失败后重新建卷，核 0644 与空表。两批数据库新会话均为 REPEATABLE-READ、自动提交、可写。清单仅去除行尾空白。B1 入口另对完整 JSON 行，B2 补采按字符串尝试号对齐。
- 2026-12-24 UTC，B1 01:31:54–01:33:03。12 条入口扣 5 次健康检查得 7 次业务，对 39 条 Go 日志。200 五次，504 两次，五份原报不完整。normal、after 第二次缺入口，其余三组首次缺入口并跳过第二次。额外 SQL 按键补读，不能当原报。四单四事件。
- B2 01:35:42–01:37:23。15 条入口扣 5 次健康检查得 10 次，对 53 条 Go 日志。200 七次，504 两次，409 一次。首读均在重发前，次读均经补采。before 首读三列全零，第二次创建 4 号。after 首读已有 5 号，次尝试回滚后查回 5 号。异载 409 保留 7 号一件，恢复 9 号。教师样卡的哈希、时刻、号码、意图与阶段吻合。
- 17 次 curl 均退出 0，每次只有一次上游尝试。四个 504 均有 UT 与取消，回滚和提交各两次，反驳以超时或取消判回滚。按键联接九笔已提交订单，重算规范化意图摘要，核订单号、事件后缀、版本 1、商品数量与解析后负载。批末总数无额外事件。逐次读主增加连接与等待，延后批查牺牲归因。停流复核、归档与数据销毁分开，两个项目 down -v 后容器、网络和卷清单均只剩表头。复现指令仅静读，无实机重跑。

**T14 通过。** 原生 Markdown 1.0。候选身份、42 件 Git 对象与磁盘摘要吻合。与实验基线相比只增加本课 33 件及两份依据，七个实验文件与副本一致。标题、页内四处跳转、预览、折叠和工作台绑定目标已核，无发布或改写入口。只审本候选，未读历史课件及其他席报告。

## 附录 · 独立核验清单

以下按候选路径、引用行和目标列 SHA-256。目录列实际子项，配置列实际目标。末列 0 为取档命令成功。「异或原无」四项均已对照网页正文，差异见上文。逐次记录首三项为尝试、HTTP、入口毫秒，随后为 Go 结果、订单数/编号/事件数、查询时点与来源，阶段后数字为 Go 毫秒。「批外补查」表示原采集窗口之外，仍属于 B1。

```text
7ca26e801d130be8be84c1e265be71784f6f70c1	refs/tags/v1.10.1
7b2881024c95a11ddb86663a616340aa3a88b67f	refs/tags/go1.27.4
1da8b0f6775ab4bfcc0112d2b5dba644fa804a6c	refs/tags/mysql-9.7.4.1
b2d89e0ae53916f28770771fbdd49c5c99c5c5a2	refs/tags/v1.40.2
8eea3285d6bdb89f8ea34632cfe7ce1608a8f374	refs/tags/v1.39.0
原件 content/01B/attachments/card.md 9772a6e1ee8be42c11c1407ceba90d21ba4af2032f17969bef3e6b3263129e51
原件 content/01B/attachments/cases.json 5112d63f0e8934f8387d7372ee40c38a607fa3d4e12e4656017cb053200e6e6b
原件 content/01B/content.md 2d8c5e148085c046580c03a6da3dd5c20498add04cd75988d30a8f31d71d3590
content.md 5 content/01B/attachments/card.md  9772a6e1ee8be42c11c1407ceba90d21ba4af2032f17969bef3e6b3263129e51
content.md 5 content/01B/content.md 本课讲义 2d8c5e148085c046580c03a6da3dd5c20498add04cd75988d30a8f31d71d3590
content.md 5 content/01B/content.md 理解验收 2d8c5e148085c046580c03a6da3dd5c20498add04cd75988d30a8f31d71d3590
content.md 136 content/01B/attachments/cases.json  5112d63f0e8934f8387d7372ee40c38a607fa3d4e12e4656017cb053200e6e6b
content.md 150 content/01B/content.md 参考答案 2d8c5e148085c046580c03a6da3dd5c20498add04cd75988d30a8f31d71d3590
content.md 204 content/01B/evidence/round1/r1-before.json  c6b4f95720f34ec91cfcbe47a5ca27fae783811aa427cb1fedfb75307f6df266
content.md 204 content/01B/evidence/round1/r1-envoy.txt  b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
content.md 204 content/01B/evidence/round1/r1-additional.txt  4668d1a0e4ed24e4025992d71238b05dfd712b062785e2199e6419c426eaf010
content.md 206 content/01B/evidence/round1/r1-after.json  b9f72f2474e12e8470e1fb7f475df2f7e5d643e2234ff4862518a029b9981045
content.md 208 content/01B/evidence/round1/r1-normal.json  44bf01c444767cd94c203c0e19834fbc4c890a0ce779b893c030bfc94a0bd3df
content.md 208 content/01B/evidence/round1/r1-conflict.json  ae8df1337c11e1d7a8101543cf543c9e96a7d96ce917a7c64021b91b7fd6d001
content.md 208 content/01B/evidence/round1/r1-recover.json  2878f850dd2ce778f51c4cca531c9356bdabcfbc2cce43b85b96cd9a2356d995
content.md 212 content/01B/evidence/observe.py  6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
content.md 214 content/01B/evidence/before.json  5b801d1498a20c78a8ca76c05d63b71a19279675c37a919d1f4fccb126b5b674
content.md 214 content/01B/evidence/after.json  c02a12f62daa707bc730634916d5d32a21ed127fe36258d16a4a42ab7b7e5c31
content.md 214 content/01B/evidence/normal.json  438e83dd8dba39ff5eb80837cc757b054c6bf66c2a0d94b25840d45b044bc487
content.md 214 content/01B/evidence/conflict.json  168582e6b43b58fc1b4134ccdc85bc384ff281c27a71f4e8f6dc7506bcb9585b
content.md 214 content/01B/evidence/recover.json  1647e8a465ae15cc96d1960f45e2dead6bde63249da9b45ee61fd7eee012f019
content.md 242 content/01B/content.md 源码与证据 2d8c5e148085c046580c03a6da3dd5c20498add04cd75988d30a8f31d71d3590
content.md 379 content/01B/evidence/round1/r1-manifest.txt  c62fd78c4491a0c3a6defb71b368d5ebeb73da8ec8204928db5d9b6b370942aa
content.md 379 content/01B/evidence/round1/r1-compose-resolved.yaml  8ff5abcc3256c7e7b1217acf6254c40393c234be7932996e7d15354b822fc936
content.md 379 content/01B/evidence/round1/r1-ledger.tsv  d109edcc21e605de149bd75bdecef2ce7117dc7566b5bda3d0d59d826be179d2
content.md 380 content/01B/evidence/manifest.txt  c028db7b93384e5b84af9c7db70d147ba99838ee8262aa005829ac70e3b141b6
content.md 380 content/01B/evidence/compose-resolved.yaml  b318af3a7d6db20df96dac3331766ee71bb637695f77253bb0cb669f902a0594
content.md 380 content/01B/evidence/ledger.tsv  ad7c6d8937c41b16bfc79e4416aa807edf72582a5b5e6efcc7e90c2f8a525d4c
content.md 386 content/01B/snippets/main.go  a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
content.md 386 content/01B/snippets/schema.sql  1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
content.md 387 content/01B/snippets/run.py  1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
content.md 387 content/01B/snippets/audit.sql  362217ca1a025f5de0da76bb89bc8577826c758435b957909ba9f59d9fa2bc88
content.md 388 content/01B/snippets/envoy.yaml  9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
content.md 388 content/01B/snippets/compose.yaml  1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
content.md 388 content/01B/snippets/Dockerfile  a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
content.md 388 content/01B/snippets/go.mod  48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
原件 content/01B/evidence/after.json c02a12f62daa707bc730634916d5d32a21ed127fe36258d16a4a42ab7b7e5c31
原件 content/01B/evidence/before.json 5b801d1498a20c78a8ca76c05d63b71a19279675c37a919d1f4fccb126b5b674
原件 content/01B/evidence/compose-resolved.yaml b318af3a7d6db20df96dac3331766ee71bb637695f77253bb0cb669f902a0594
原件 content/01B/evidence/conflict.json 168582e6b43b58fc1b4134ccdc85bc384ff281c27a71f4e8f6dc7506bcb9585b
原件 content/01B/evidence/ledger.tsv ad7c6d8937c41b16bfc79e4416aa807edf72582a5b5e6efcc7e90c2f8a525d4c
原件 content/01B/evidence/manifest.txt c028db7b93384e5b84af9c7db70d147ba99838ee8262aa005829ac70e3b141b6
原件 content/01B/evidence/normal.json 438e83dd8dba39ff5eb80837cc757b054c6bf66c2a0d94b25840d45b044bc487
原件 content/01B/evidence/observe.py 6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
原件 content/01B/evidence/recover.json 1647e8a465ae15cc96d1960f45e2dead6bde63249da9b45ee61fd7eee012f019
原件 content/01B/evidence/round1/r1-additional.txt 4668d1a0e4ed24e4025992d71238b05dfd712b062785e2199e6419c426eaf010
原件 content/01B/evidence/round1/r1-after.json b9f72f2474e12e8470e1fb7f475df2f7e5d643e2234ff4862518a029b9981045
原件 content/01B/evidence/round1/r1-before.json c6b4f95720f34ec91cfcbe47a5ca27fae783811aa427cb1fedfb75307f6df266
原件 content/01B/evidence/round1/r1-compose-resolved.yaml 8ff5abcc3256c7e7b1217acf6254c40393c234be7932996e7d15354b822fc936
原件 content/01B/evidence/round1/r1-conflict.json ae8df1337c11e1d7a8101543cf543c9e96a7d96ce917a7c64021b91b7fd6d001
原件 content/01B/evidence/round1/r1-envoy.txt b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
原件 content/01B/evidence/round1/r1-ledger.tsv d109edcc21e605de149bd75bdecef2ce7117dc7566b5bda3d0d59d826be179d2
原件 content/01B/evidence/round1/r1-manifest.txt c62fd78c4491a0c3a6defb71b368d5ebeb73da8ec8204928db5d9b6b370942aa
原件 content/01B/evidence/round1/r1-normal.json 44bf01c444767cd94c203c0e19834fbc4c890a0ce779b893c030bfc94a0bd3df
原件 content/01B/evidence/round1/r1-recover.json 2878f850dd2ce778f51c4cca531c9356bdabcfbc2cce43b85b96cd9a2356d995
原件 content/01B/render.json 3dae2282534a8aeec5361baac4b5140dc3cb8805661d10f51e3ff2becfd25643
原件 content/01B/snippets/Dockerfile a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
原件 content/01B/snippets/audit.sql 362217ca1a025f5de0da76bb89bc8577826c758435b957909ba9f59d9fa2bc88
原件 content/01B/snippets/compose.yaml 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
原件 content/01B/snippets/envoy.yaml 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
原件 content/01B/snippets/go.mod 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
原件 content/01B/snippets/main.go a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
原件 content/01B/snippets/run.py 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
原件 content/01B/snippets/schema.sql 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
原件 content/01B/workbench/cases.css f573107630f10f0420b10e9ac89ebf6ae20728f9e610e92376baa9ee1d27ab00
原件 content/01B/workbench/cases.js d1fca4cf89949e1c940ecc71f164c68033d7b0a1d13f15a228c1753bd305aa61
原件 docs/acceptance/01B/experiment.md 0b565cbd81ecaf61e764a5c2d45e576bc782b1541db4cfccdfaa5a17593771bd
experiment.md 5 labs/week-01 目录 ['Dockerfile', 'compose.yaml', 'envoy.yaml', 'go.mod', 'main.go', 'run.py', 'schema.sql']
experiment.md 77 content/01B/evidence/round1 目录 ['r1-additional.txt', 'r1-after.json', 'r1-before.json', 'r1-compose-resolved.yaml', 'r1-conflict.json', 'r1-envoy.txt', 'r1-ledger.tsv', 'r1-manifest.txt', 'r1-normal.json', 'r1-recover.json']
experiment.md 89 content/01B/evidence/round1/r1-envoy.txt  b24b6246113e9f9c974adde8f04805c85c29a6affbb79d65ff79c8e72063f763
experiment.md 93 content/01B/evidence/observe.py  6a4ba405704a523cbdcc531c3dc45f0124d41722955cb9029a96eae3775f1008
experiment.md 118 content/01B/evidence 目录 ['after.json', 'before.json', 'compose-resolved.yaml', 'conflict.json', 'ledger.tsv', 'manifest.txt', 'normal.json', 'observe.py', 'recover.json', 'round1']
原件 docs/acceptance/01B/research.md 5e4cbc70ff3d08172082e17648d3cbe850952f1ee7e2aac84ac9af78d91bdc5c
research.md 3 research-sources.md  f0c3d877360e19904a36fa3c940d46f676f054ca77dd4593e6433eb0cc561ff8
research.md 3 curriculum-spec.md 统一业务实验 a2e40a213c37a71a0649cca8c183b870b87a3f5be54a3af30f5cd7306e89cce8
research.md 17 labs/week-01/compose.yaml L1-L35 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
research.md 17 labs/week-01/Dockerfile  a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
research.md 17 labs/week-01/go.mod  48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
research.md 21 labs/week-01/envoy.yaml L12-L51 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
research.md 23 labs/week-01/envoy.yaml L26-L40 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
research.md 25 labs/week-01/main.go L91-L101 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 37 labs/week-01/main.go L57-L89 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 37 labs/week-01/schema.sql  1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
research.md 37 labs/week-01/main.go L113-L145 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 39 labs/week-01/main.go L151-L209 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 39 labs/week-01/main.go L103-L112 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 39 labs/week-01/main.go L51-L55 a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
research.md 41 labs/week-01/run.py L31-L101 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
research.md 41 labs/week-01/run.py L133-L183 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
原件 labs/week-01/Dockerfile a35739bbedb77cd8148d9aec338ae9257bbe71363dabd3b936410e0377cc8dce
原件 labs/week-01/compose.yaml 1e34f4de006eb7c9bd785fa690420e9cb6c40e0af068f78e4a05f753c65feea6
原件 labs/week-01/envoy.yaml 9862fef28fd134b27ca5a2cd40a701c64f2acfc85b0bad2d6b9fbd0d8290e3f1
原件 labs/week-01/go.mod 48a64258e8243aed80d5c6b17878597aa3290b2cbe51de75fba98f7531940a38
原件 labs/week-01/main.go a5ea0f35a99ccf5096e3d67ce046f2a5fd5bbaddbd7c4d93d407f7f8162cd980
原件 labs/week-01/run.py 1da748b6d35f820e7217a11728108840d2827b333ab13db391756fdacf869170
原件 labs/week-01/schema.sql 1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b
collapse section ['本课讲义']
collapse section ['参考答案']
collapse section ['源码与证据']
preview resource ./evidence/observe.py
preview resource ./snippets/main.go
preview resource ./snippets/run.py
preview resource ./snippets/schema.sql
preview resource ./snippets/envoy.yaml
preview resource ./snippets/compose.yaml
preview resource ./snippets/go.mod
preview resource ./snippets/Dockerfile
preview resource ./snippets/audit.sql
preview resource ./attachments/card.md
preview resource ./evidence/normal.json
preview resource ./evidence/before.json
preview resource ./evidence/after.json
preview resource ./evidence/conflict.json
preview resource ./evidence/recover.json
preview resource ./evidence/round1/r1-normal.json
preview resource ./evidence/round1/r1-before.json
preview resource ./evidence/round1/r1-after.json
preview resource ./evidence/round1/r1-conflict.json
preview resource ./evidence/round1/r1-recover.json
workbench resource ./attachments/cases.json
workbench script ./workbench/cases.js
workbench style ./workbench/cases.css
https://github.com/golang/go/blob/go1.27.4/src/net/http/request.go [('content.md', 395, 'L354-L360'), ('research.md', 25, 'L354-L360')] c3257079994b4e4f74f01cef72508919983ba31f91fcf599d348e9d52cec1540 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.cc [('content.md', 394, 'L1370-L1457'), ('research.md', 21, 'L1370-L1457'), ('research.md', 21, 'L1288-L1296'), ('research.md', 21, 'L1591-L1633')] ffbf8ebebd66a0079808befcc4ee6015afdff0eeeb76fcd984dca3bf50355b6e 相同 0
https://github.com/go-sql-driver/mysql/blob/v1.10.1/transaction.go [('content.md', 396, 'L15-L45'), ('research.md', 29, 'L15-L45')] 43ec4944533ae998a841c2c3a3f24f8fd93e42b74547a784725aeb6be603ff7a 相同 0
https://github.com/envoyproxy/envoy/blob/v1.39.0/api/envoy/config/route/v3/route_components.proto [('content.md', 394, 'L1373-L1384'), ('research.md', 21, 'L1373-L1384')] e5b3d63d771b6c928991ab7ed5cfdf99b2cd595fe9fdf83cc6468cd81b7e438b 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/api/envoy/config/route/v3/route_components.proto [('content.md', 394, 'L1414-L1425'), ('research.md', 21, 'L1414-L1425')] 204da58ba794e9c884fb9a52f1f315c353c2585bfe5ff7a5baf0d23f6775d6ec 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/test/common/router/router_test.cc [('content.md', 394, 'L1768-L1802'), ('research.md', 23, 'L1768-L1802')] 9f71483a81af0eb3a3cbe6901bb2caa3cf887fe186dca8b15718e969fed951c1 相同 0
https://github.com/golang/go/blob/go1.27.4/src/context/context.go [('content.md', 395, 'L582-L611'), ('research.md', 25, 'L582-L611')] 971f00ffa375b79d3f65e6da33cca3a493cc3fce091c589233abfb4283e29b7d 相同 0
https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql.go [('content.md', 395, 'L2292-L2365'), ('research.md', 27, 'L1864-L1933'), ('research.md', 27, 'L2212-L2228'), ('research.md', 27, 'L2514-L2523'), ('research.md', 27, 'L2292-L2365')] 5d5ec3cd3519e1d4a388a372e29ddeaedea45dde86845cb4e9002a5ef52f27f0 相同 0
https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/transaction.cc [('content.md', 397, 'L233-L248'), ('research.md', 33, 'L233-L248'), ('research.md', 33, 'L395-L407')] d8f9cf5582856c8407b4b11cbd42c6ebed5a0ee395d03ee1789932799e85de51 相同 0
https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/mysql-test/t/commit.test [('content.md', 397, 'L56-L81'), ('research.md', 35, 'L56-L81')] 640316953f73c804d7a2f9b669e2791f5a9591c26ea825019d82f691f018e9e8 相同 0
https://github.com/go-sql-driver/mysql/blob/v1.10.1/connection.go [('content.md', 396, 'L460-L472'), ('research.md', 29, 'L460-L472')] dc9eed2dc445196caac176e8f9f89e6c602900c15e475fec432b86451f6f4bde 相同 0
https://dev.mysql.com/doc/refman/9.7/en/innodb-consistent-read.html [('content.md', 397, ''), ('research.md', 35, '')] 0b9e2affd86eb6509bf3fda19a39f41252d74a1675f62c31b2b55756e86bcbfa 异或原无 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/faq/configuration/timeouts.rst [('research.md', 21, 'L129-L163')] bc1f3994f2b19ceeea07241ef5c55e80f889abe8f98e41f33a8909d0ddebe510 相同 0
https://dev.mysql.com/doc/relnotes/mysql/9.7/en/ [('research.md', 17, '')] c6c73e61d6bf00bd4b2d200c91235b4eda4a849e85258b862e80f96099bdcc8c 异或原无 0
https://github.com/go-sql-driver/mysql/blob/v1.10.1/README.md [('research.md', 17, 'L48-L49'), ('research.md', 29, 'L529-L540')] 19393e3f1a9b4303cb7e64ad9163e3ea3e61d57d975f1028c0e1a7979a03f0a1 相同 0
https://dev.mysql.com/doc/refman/9.7/en/mysql-nutshell.html [('research.md', 17, '')] 543eccdc95ba33c824da27362afa142eb12101cdf8418f31d4f66411b4b16733 异或原无 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/router/router.h [('research.md', 21, 'L694')] a25036e30dc67ab0f53bcff7969653ecc1f156851c7429c74277d2a6f64f5543 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/source/common/stream_info/utility.h [('research.md', 23, 'L81-L152')] b797b230ee5d56d0b534b44cdec6e983f73b9757cb93355bf4c548b580297b36 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/envoy/stream_info/stream_info.h [('research.md', 23, 'L211')] 686f146cfc8b1901d99eb4dde34e150db56f46116e5ef503d80aaa2cedde2d38 相同 0
https://github.com/golang/go/blob/go1.27.4/src/net/http/server.go [('research.md', 25, 'L799-L817')] 10c0a1fa7cc5224c949f57b7054e025bede1a6d0662fef90473d799ee95e405b 相同 0
https://github.com/envoyproxy/envoy/blob/v1.40.2/docs/root/configuration/advanced/substitution_formatter.rst [('research.md', 23, 'L178-L231'), ('research.md', 23, 'L351-L355')] 3bd45d19e4138144c6a2490154a6ca73ff05ce8b15b2e6f8d18fa7906a621793 相同 0
https://github.com/golang/go/blob/go1.27.4/src/context/x_test.go [('research.md', 25, 'L873-L889')] 9405e74c4a2a308e908d7f0b52111151d4714b276df09ce22101776d8a543455 相同 0
https://github.com/golang/go/blob/go1.27.4/src/database/sql/sql_test.go [('research.md', 27, 'L3232-L3299')] cc370649f5e0aee8171bde3094ddaa73ede9af7e3909b0adf8813adc0a65bc68 相同 0
https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/sql/handler.cc [('research.md', 33, 'L1686-L1711')] 6fd016d861f4244595d88c4204fc6da98c4ec4e5a20e309ea95be22d420886f8 相同 0
https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/read/read0read.cc [('research.md', 35, 'L446-L469')] faf3218902c11d0c92fe69656f4edde3e96ddda0c7a4817a959e302e097b24c7 相同 0
https://github.com/mysql/mysql-server/blob/mysql-9.7.4.1/storage/innobase/include/read0types.h [('research.md', 35, 'L163-L183')] e2f9164eb7294d694e3c57e8953f0a80aa586a50546821f077bc90d07102b57e 相同 0
https://dev.mysql.com/doc/refman/9.7/en/commit.html [('research.md', 33, '')] 41a23650a09829ae521e82754401a3ece0517ade7a16f00c73b8e522fde3800c 异或原无 0
intent 263AA6378D361FB267FF6C029128D655101766A6C5224FC44DAA470752952583
B 1 原始 API 39 入口 12 总账 {'req-79ce7e049e2b4b89afa030a309900469': '1', 'req-27ab5770d4994b68a38aab958fd826e1': '4', 'req-0ce768268dcf405b8fe51aa705b87803': '6', 'req-b23f43b6606447599fcf4ac9a7c5dd86': '7'}
normal lab-52da45fcb1a14866940b6cd0b7f07d0a req-79ce7e049e2b4b89afa030a309900469
{'mysql': '9.7.4.1', 'envoy': 'envoy  version: b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/1.40.2/Clean/RELEASE/BoringSSL', 'go': 'go version go1.27.4 linux/amd64'} {'mysql': 'sha256:fcf78db8f5236fc7e8d89b631c17906ce684cb3174076f1d404e6fb348b98c03', 'api': 'sha256:5febb52c714dc485200060b27e97988bb430bb7869118855144cc21a96bbcc1f', 'envoy': 'sha256:0ca959846659403e7273526abfef31ec2e910c3a1735fcf73323eaa5cc80ed5e'}
1 200 24 commit_ok 1/1/1 2026-12-24T01:32:04.198130+00:00 原 received@0 both_inserted@14 commit_called@14 commit_ok@18 response_write_attempt@19 attempt_end@19
2 200 14 duplicate_read 1/1/1 批外补查 补 received@0 rollback_ok@7 duplicate_read@10 attempt_end@10
before lab-60f83e35a0fc4d378e20ed9985872656 req-4e0104a9fae8470998eb6bec258b8259
1 504 609 rollback_ok 0/0/0 批外补查 补 received@0 both_inserted@3 before_commit_wait@3 request_canceled@610 rollback_ok@623 attempt_end@624
after lab-6a0c062696ea4ca483aa2133f2e23ebd req-27ab5770d4994b68a38aab958fd826e1
1 504 601 commit_ok 1/4/1 2026-12-24T01:32:34.006701+00:00 原 received@0 both_inserted@1 commit_called@1 commit_ok@7 after_commit_wait@7 request_canceled@597 attempt_end@597
2 200 12 duplicate_read 1/4/1 批外补查 补 received@0 rollback_ok@2 duplicate_read@7 attempt_end@7
conflict lab-2387c66e8a5b41efb7e136c1ed22e091 req-0ce768268dcf405b8fe51aa705b87803
1 200 17 commit_ok 1/6/1 批外补查 补 received@0 both_inserted@7 commit_called@9 commit_ok@13 response_write_attempt@13 attempt_end@13
recover lab-f930dd2d0c794668958e2a53b4b85d52 req-b23f43b6606447599fcf4ac9a7c5dd86
1 200 9 commit_ok 1/7/1 批外补查 补 received@0 both_inserted@2 commit_called@2 commit_ok@7 response_write_attempt@7 attempt_end@7
Counter({200: 5, 504: 2}) 原缺 5 清理 ['NAME      IMAGE     COMMAND   SERVICE   CREATED   STATUS    PORTS', 'DRIVER    VOLUME NAME', 'NETWORK ID   NAME      DRIVER    SCOPE', '2026-12-24T01:33:12+00:00']
B 2 原始 API 53 入口 15 总账 {'req-b880060efa44467d8641e2b14fd3e24a': '1', 'req-e53223a566ea402a8ef14b1d083d51c2': '4', 'req-1d8f2056831f49f3bf2015c45fdfb956': '5', 'req-fb530f2b20c340b282e7228cfed3eefe': '7', 'req-136343b57ef14647871d6db0639dc1f4': '9'}
normal lab-cf2752b9caa24e8e8ed0225082cbd8e7 req-b880060efa44467d8641e2b14fd3e24a
1 200 51 commit_ok 1/1/1 2026-12-24T01:35:52.419354+00:00 原 received@0 both_inserted@34 commit_called@34 commit_ok@44 response_write_attempt@44 attempt_end@45
2 200 16 duplicate_read 1/1/1 2026-12-24T01:36:02.440146+00:00 补 received@0 rollback_ok@7 duplicate_read@9 attempt_end@9
before lab-38074063f0834bfd99735ebc5dd88e2f req-e53223a566ea402a8ef14b1d083d51c2
1 504 618 rollback_ok 0/0/0 2026-12-24T01:36:12.261772+00:00 原 received@0 both_inserted@6 before_commit_wait@6 request_canceled@610 rollback_ok@647 attempt_end@647
2 200 16 commit_ok 1/4/1 2026-12-24T01:36:23.302592+00:00 补 received@0 both_inserted@6 commit_called@7 commit_ok@12 response_write_attempt@13 attempt_end@13
after lab-811c657667624cbd8093361e3fb988dc req-1d8f2056831f49f3bf2015c45fdfb956
1 504 609 commit_ok 1/5/1 2026-12-24T01:36:32.594719+00:00 原 received@0 both_inserted@2 commit_called@2 commit_ok@4 after_commit_wait@4 request_canceled@603 attempt_end@603
2 200 6 duplicate_read 1/5/1 2026-12-24T01:36:42.639784+00:00 补 received@0 rollback_ok@2 duplicate_read@3 attempt_end@3
conflict lab-fe905addf5534467ad6663568651ad54 req-fb530f2b20c340b282e7228cfed3eefe
1 200 25 commit_ok 1/7/1 2026-12-24T01:36:52.701688+00:00 原 received@0 both_inserted@15 commit_called@16 commit_ok@21 response_write_attempt@21 attempt_end@21
2 409 8 conflict 1/7/1 2026-12-24T01:37:02.258276+00:00 补 received@0 rollback_ok@4 conflict@5 attempt_end@5
recover lab-7e7da231cd424e40b75e38cfa4178b56 req-136343b57ef14647871d6db0639dc1f4
1 200 65 commit_ok 1/9/1 2026-12-24T01:37:12.419951+00:00 原 received@0 both_inserted@10 commit_called@11 commit_ok@47 response_write_attempt@48 attempt_end@49
2 200 13 duplicate_read 1/9/1 2026-12-24T01:37:23.013068+00:00 补 received@0 rollback_ok@8 duplicate_read@9 attempt_end@10
Counter({200: 7, 504: 2, 409: 1}) 原缺 5 清理 ['NAME      IMAGE     COMMAND   SERVICE   CREATED   STATUS    PORTS', 'DRIVER    VOLUME NAME', 'NETWORK ID   NAME      DRIVER    SCOPE', '2026-12-24T01:37:33+00:00']
```

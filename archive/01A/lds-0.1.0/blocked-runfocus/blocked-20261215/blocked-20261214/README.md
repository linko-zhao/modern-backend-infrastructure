# 01A · 超时以后，订单到底成功了吗？

本次仅提供诊断用离线 HTML。内容 Content Ready，构建 Built，页面未通过，S8 未进入，运行 Blocked。未发布，未启动调度。

**S7 阻断，未达到 Verified。** 末轮两席对 I16 的处理意见不同。独立仲裁在原版上复现了两项影响实际操作的风险。I15 在手动滚动、跨章和后退后，屏外讲义及下载链接仍可被键盘激活。I16 在 320 和 390 像素下，粘性顶栏可完全遮住焦点，空格仍会展开讲义。两项均按 P1 风险处理，违反 D04、D08，T12 未通过。席位原始 P2 记录与处置意见原样保留。页面已用完三轮整改预算，隔离试修未合入。见[独立裁定](audit/mbi-focus-adjudication.md)，[诊断材料核查](audit/mbi-diagnostic.md)另列链接、附件、版本和保护检查。

[下载诊断版 HTML](01A.html) · [运行记录](run.json) · [双仓对照](dual.md) · [最终交付独审](audit/final-delivery.md) · [独审实测](audit/delivery-browser.zip) · [文件校验](SHA256SUMS) · [实施基线](baseline.md) · [主控手册](../../production/controller.md)

关联 #21、#22。[执行契约设计](execution-design.md)记录开工时计划，实际操作见[领域命令](../../production/mbi-cli.md)。本次从现有候选重新核证，未沿用旧版 Reviewed。

[运行证据包](evidence.zip)含原始报告、命令、日志、回执、历次断点及封存产物。浏览器截图按原路径分包，见[完整证据下载](#完整证据下载)。解压全部包后以运行目录为基准解析引用。

## 身份与范围

| 对象 | 版本或 SHA-256 |
|---|---|
| runId | `mbi-20261214` |
| 开工 main | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| 工程基线 | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| 候选提交 | `822aae37a10acb4384746e0555433e4c024c9821e391d664de631f20adaec186` |
| 候选 ID | `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` |
| 构建提交 | `9e13453362199f240806e077a8079f8b7f55c53e03035f0e3197f194a5eea5e6` |
| 页面 ID | `6647f3eaeeac40bf862582b93775e924677b7f0fc3e9ca1f7d9459b907029dc3` |
| HTML | `3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec` |
| 教学输入 content/01A/content.md | `57894ed16ca9ac9f880c74c6753eeaf4da448ad751d93505e638e697387ec238` |
| 教学输入 content/01A/lesson-source.json | `6ac4396a14de4a69f03c6b096f0768bcb760ccb95bb893b313067f06beebeca5` |
| 教学输入 content/01A/order.svg | `4cafbd227b5841b68162cc0834f7db0bb27d05b41c7e7e93fa4c85ddb8542368` |
| 教学输入 content/01A/render.json | `a801ccb9ed005eaf3c1c12091135dda294816401abc1693736a4a823274a9dd5` |
| 教学输入 content/01A/replay.json | `ea50123fd7f32e0da6c24a754990d57253e4cb465c11f260282d52e6b918b4c0` |
| 教学输入 content/01A/sources.json | `0745cc051f47143ef9cf3ea9f707bd005632c2d244bdeffb1d8309cbc233625a` |
| 教学输入 content/01A/timeline.svg | `dda6e2e2c7fdf6d944e5939a1d49963775bd79d93603e0f9acef2c37067433d7` |
| 构建输入 content/01A/lesson-source.json | `886db72b8d0460099317cad63606eb97bb3c51a16d99af2555edb0fca7f90a96` |
| 构建输入 content/01A/review.md | `11ef7444f5191ae3feb5acc2a0e837715dbef4360b42a9f3f3c8c9cd0c73e205` |
| 构建输入 package-lock.json | `245fa3b91c4292762439c573d0978865f46a2da43d3971fd0c44e9a9db850ae7` |
| 构建输入 vendor/lds/learning-design-system-0.1.0.zip | `3e724e782c93faa0575ed8d1bdb22e01ad6c8f836cc9193019b22f1c4977923a` |
| 构建输入 vendor/lds/vendor-lock.json | `cf39e6d08bfb314e5a81b6af633939b943a8ff6185f548c4015424e124c89e40` |

冻结 15 项教学与工程输入。构建清单含 42 项，版本和构建参数见 run.json 的 pages。LDS v0.1.0。

本课为 K01 A 课。五组回放按 L1 推演，L2 未取得，L3 未执行。未验证实机订单结果。

## 任务与证据

| 阶段 | 角色 | 轮次 | 结果 | 报告 |
|---|---|---|---|---|
| S1 | preflight | 0 | pass | [6 项](reports/preflight.json) |
| S2 | research | 0 | pass | [1 项](reports/research.json) |
| S2 | design | 0 | pass | [1 项](reports/design.json) |
| S3 | author | 0 | pass | [1 项](reports/author.json) |
| S4 | teaching | 0 | pass | [10 项](reports/teaching-4f1aa78447dc.json) |
| S4 | technical | 0 | pass | [11 项](reports/technical-2355743d1bd0.json) |
| S6 | build | 0 | pass | [6 项](reports/build-6b280ca1bb53.json) |
| S7 | functional | 0 | fail | [33 项](reports/functional-8f7540c17034.json) |
| S7 | visual | 0 | fail | [21 项](reports/visual-688e95eb505a.json) |
| S7 | page-fix | 1 | pass | [1 项](reports/page-fix-93654f3daafe.json) |
| S6 | build | 1 | pass | [6 项](reports/build-325afaf101bf.json) |
| S7 | functional | 1 | fail | [33 项](reports/functional-68c9b99877ab.json) |
| S7 | visual | 1 | pass | [21 项](reports/visual-faafa9155d83.json) |
| S7 | page-fix | 2 | pass | [1 项](reports/page-fix-2dd62a2f69ad.json) |
| S6 | build | 2 | pass | [6 项](reports/build-95176c29b582.json) |
| S7 | functional | 2 | pass | [33 项](reports/functional-54eeafed4c52.json) |
| S7 | visual | 2 | fail | [21 项](reports/visual-87aedd6d5f70.json) |
| S7 | page-fix | 3 | pass | [1 项](reports/page-fix-1b5405923c9a.json) |
| S6 | build | 3 | pass | [6 项](reports/build-52e432e54f26.json) |
| S7 | functional | 3 | pass | [33 项](reports/functional-1e9e690c0e25.json) |
| S7 | visual | 3 | pass | [21 项](reports/visual-e788176edacb.json) |
| S7 | page-fix | 3 | pass | [1 项](reports/page-fix-80467ae60ef4.json) |
| S7 | functional | 3 | fail | [33 项](reports/functional-9d503e1b54d9.json) |
| S7 | visual | 3 | pass | [21 项](reports/visual-1dfcc92dc1ba.json) |

## 整改与建议

内容整改 0/3 轮，页面整改 3/3 轮。开工时的 S3 复核与工程修订单列，不计入这两类预算。

| 任务 | 发现 | 等级 | 当轮处置 | 观察 |
|---|---|---|---|---|
| teaching-4f1aa78447dc | T-DING-01 | P3 | suggestion | 单从丁的初态无法知晓报告计数，选择证据不足有据可依。末步才出现 1/0，参考答案直接写丁选对账不一致，读者可能把合理的初判误认为答错。 |
| functional-8f7540c17034 | F01 | P1 | open | 320 与 390 下两个仅有 viewBox 的 SVG 被压到 288 与 358 px。时间线最小字折合 4.8 与 5.97 CSS px，订单图为 6.12 与 7.61 px。具名区域可聚焦，但 scrollWidth 等于 clientWidth，按右方向键位移 0，无法读清箭头与标签。 |
| functional-8f7540c17034 | F02 | P2 | open | 320×900 依次导航到 #参考答案 和 #源码与证据，保留答案展开后刷新。答案默认关闭使布局变化，焦点仍在源码 H2，顶边由 81.45 变为 −482.33 px，首段与入口跳出视口。 |
| functional-8f7540c17034 | F03 | P2 | open | 页首 Enter 打开讲义，关闭 summary 后在同一 hash 再次通过页首 Enter 打开。原生折叠展开，焦点丢到 BODY，summary 在视口上方，无法直接按空格关闭。 |
| visual-688e95eb505a | V01 | P1 | open | 320 下两图被缩成 288px，按 viewBox 折算 17 和 16 单位字仅约 6.12 和 4.80px。390 下也仅 7.61 和 5.97px。明示横移却无滚动余量，右键及拉至末端仍为零。 |
| visual-688e95eb505a | V02 | P1 | open | 1440 首屏 Tab 到目录仅见下边线，首项两侧被裁，Esc 收起后焦点仍在摘要但轮廓不可见。 |
| visual-688e95eb505a | V03 | P1 | open | 基线下一步连续 Enter 四次或播放结束，原按钮 disabled，activeElement 变 BODY，焦点环消失。再 Tab 才落到复位。 |
| visual-688e95eb505a | V04 | P1 | open | 320×900 单独将标准字体设为 32px 后，乙只显示到首个响应，订单与待办均不存在截到均，关键否定不可见。 |
| visual-688e95eb505a | V05 | P2 | open | 丁 1/2 播放时出现两个执行中。末步下一步与播放均禁用，诊断下方仍显示可步进、播放或复位。 |
| visual-688e95eb505a | V06 | P2 | open | 320 下 API 内部约 1187px，视区不足 288px。三块可聚焦且能横移，但无可见滚动提示、region 和关联描述。 |
| functional-68c9b99877ab | I2 | P1 | fixed | 320 与 390 下两个仅有 viewBox 的 SVG 被压到 288 与 358 px。时间线最小字折合 4.8 与 5.97 CSS px，订单图为 6.12 与 7.61 px。具名区域可聚焦，但 scrollWidth 等于 clientWidth，按右方向键位移 0，无法读清箭头与标签。 |
| functional-68c9b99877ab | I3 | P2 | fixed | 320×900 依次导航到 #参考答案 和 #源码与证据，保留答案展开后刷新。答案默认关闭使布局变化，焦点仍在源码 H2，顶边由 81.45 变为 −482.33 px，首段与入口跳出视口。 |
| functional-68c9b99877ab | I4 | P2 | fixed | 页首 Enter 打开讲义，关闭 summary 后在同一 hash 再次通过页首 Enter 打开。原生折叠展开，焦点丢到 BODY，summary 在视口上方，无法直接按空格关闭。 |
| functional-68c9b99877ab | I5 | P1 | fixed | 320 下两图被缩成 288px，按 viewBox 折算 17 和 16 单位字仅约 6.12 和 4.80px。390 下也仅 7.61 和 5.97px。明示横移却无滚动余量，右键及拉至末端仍为零。 |
| functional-68c9b99877ab | I6 | P1 | fixed | 1440 首屏 Tab 到目录仅见下边线，首项两侧被裁，Esc 收起后焦点仍在摘要但轮廓不可见。 |
| functional-68c9b99877ab | I7 | P1 | fixed | 基线下一步连续 Enter 四次或播放结束，原按钮 disabled，activeElement 变 BODY，焦点环消失。再 Tab 才落到复位。 |
| functional-68c9b99877ab | I8 | P1 | fixed | 320×900 单独将标准字体设为 32px 后，乙只显示到首个响应，订单与待办均不存在截到均，关键否定不可见。 |
| functional-68c9b99877ab | I9 | P2 | fixed | 丁 1/2 播放时出现两个执行中。末步下一步与播放均禁用，诊断下方仍显示可步进、播放或复位。 |
| functional-68c9b99877ab | I10 | P2 | fixed | 320 下 API 内部约 1187px，视区不足 288px。三块可聚焦且能横移，但无可见滚动提示、region 和关联描述。 |
| functional-68c9b99877ab | I11 | P2 | open | 答案→源码→刷新→后退→前进，焦点与片段已是源码，标题却在视口下方，详见 I11。在 320/390/1440 × 900 下标题上沿分别为 1544.58、1342.70、992.75 px，当前目录仍为理解验收。 |
| visual-faafa9155d83 | I2 | P1 | fixed | 320 与 390 下两个仅有 viewBox 的 SVG 被压到 288 与 358 px。时间线最小字折合 4.8 与 5.97 CSS px，订单图为 6.12 与 7.61 px。具名区域可聚焦，但 scrollWidth 等于 clientWidth，按右方向键位移 0，无法读清箭头与标签。 |
| visual-faafa9155d83 | I3 | P2 | fixed | 320×900 依次导航到 #参考答案 和 #源码与证据，保留答案展开后刷新。答案默认关闭使布局变化，焦点仍在源码 H2，顶边由 81.45 变为 −482.33 px，首段与入口跳出视口。 |
| visual-faafa9155d83 | I4 | P2 | fixed | 页首 Enter 打开讲义，关闭 summary 后在同一 hash 再次通过页首 Enter 打开。原生折叠展开，焦点丢到 BODY，summary 在视口上方，无法直接按空格关闭。 |
| visual-faafa9155d83 | I5 | P1 | fixed | 320 下两图被缩成 288px，按 viewBox 折算 17 和 16 单位字仅约 6.12 和 4.80px。390 下也仅 7.61 和 5.97px。明示横移却无滚动余量，右键及拉至末端仍为零。 |
| visual-faafa9155d83 | I6 | P1 | fixed | 1440 首屏 Tab 到目录仅见下边线，首项两侧被裁，Esc 收起后焦点仍在摘要但轮廓不可见。 |
| visual-faafa9155d83 | I7 | P1 | fixed | 基线下一步连续 Enter 四次或播放结束，原按钮 disabled，activeElement 变 BODY，焦点环消失。再 Tab 才落到复位。 |
| visual-faafa9155d83 | I8 | P1 | fixed | 320×900 单独将标准字体设为 32px 后，乙只显示到首个响应，订单与待办均不存在截到均，关键否定不可见。 |
| visual-faafa9155d83 | I9 | P2 | fixed | 丁 1/2 播放时出现两个执行中。末步下一步与播放均禁用，诊断下方仍显示可步进、播放或复位。 |
| visual-faafa9155d83 | I10 | P2 | fixed | 320 下 API 内部约 1187px，视区不足 288px。三块可聚焦且能横移，但无可见滚动提示、region 和关联描述。 |
| visual-faafa9155d83 | V11 | P3 | suggestion | API、DDL、RUN 在各自题干两端各出现一次。320 下换行时重复编号增加扫读负担。 |
| functional-54eeafed4c52 | I11 | P2 | fixed | 答案→源码→刷新→后退→前进，焦点与片段已是源码，标题却在视口下方，详见 I11。在 320/390/1440 × 900 下标题上沿分别为 1544.58、1342.70、992.75 px，当前目录仍为理解验收。 |
| functional-54eeafed4c52 | F3 | P3 | suggestion | 从答案进入源码、刷新、后退，答案标题可见，Chromium 仍把焦点留在视口下的源码标题。三宽下一次 Tab 都到来源索引，可能跳过讲义开关。 |
| visual-87aedd6d5f70 | I11 | P2 | fixed | 答案→源码→刷新→后退→前进，焦点与片段已是源码，标题却在视口下方，详见 I11。在 320/390/1440 × 900 下标题上沿分别为 1544.58、1342.70、992.75 px，当前目录仍为理解验收。 |
| visual-87aedd6d5f70 | V12 | P2 | open | 目录用Enter依次到第一章与两条时间线，后退再前进。三宽标题可见，焦点仍在第一章（y为−4551、−3917、−2637），Tab把视图从4809/4175/2792带回496/395/75，跳至导读链接。答案→源码→刷新→后退时也保留离屏源码焦点，Tab直接越过讲义。 |
| functional-1e9e690c0e25 | I14 | P2 | fixed | 目录用Enter依次到第一章与两条时间线，后退再前进。三宽标题可见，焦点仍在第一章（y为−4551、−3917、−2637），Tab把视图从4809/4175/2792带回496/395/75，跳至导读链接。答案→源码→刷新→后退时也保留离屏源码焦点，Tab直接越过讲义。 |
| visual-e788176edacb | I14 | P2 | fixed | 目录用Enter依次到第一章与两条时间线，后退再前进。三宽标题可见，焦点仍在第一章（y为−4551、−3917、−2637），Tab把视图从4809/4175/2792带回496/395/75，跳至导读链接。答案→源码→刷新→后退时也保留离屏源码焦点，Tab直接越过讲义。 |
| visual-e788176edacb | V41 | P2 | open | 1440×900 目录先到首章、时间线，后退再前进，滚410，到源码再后退。位置恢复3202，但焦点在源码 y=5184，再 Tab 跳到来源索引，页面 y=8000，丢失续读位置。 |
| visual-e788176edacb | V42 | P2 | open | 320/390×900 答案→源码→刷新→后退→Tab 到讲义，再前进到源码。旧讲义摘要 y约−12至32，落在65高顶栏后。 |
| functional-9d503e1b54d9 | I15 | P2 | residual | 1440×900 目录先到首章、时间线，后退再前进，滚410，到源码再后退。位置恢复3202，但焦点在源码 y=5184，再 Tab 跳到来源索引，页面 y=8000，丢失续读位置。 |
| functional-9d503e1b54d9 | I16 | P2 | open | 320/390×900 答案→源码→刷新→后退→Tab 到讲义，再前进到源码。旧讲义摘要 y约−12至32，落在65高顶栏后。 |
| visual-1dfcc92dc1ba | I15 | P2 | residual | 1440×900 目录先到首章、时间线，后退再前进，滚410，到源码再后退。位置恢复3202，但焦点在源码 y=5184，再 Tab 跳到来源索引，页面 y=8000，丢失续读位置。 |
| visual-1dfcc92dc1ba | I16 | P2 | residual | 320/390×900 答案→源码→刷新→后退→Tab 到讲义，再前进到源码。旧讲义摘要 y约−12至32，落在65高顶栏后。 |

按根因合并看，I2 与 I5 是同一宽图可读性问题。I3 与 I11 分别覆盖刷新和前进，I13 与 I14 涉及同一键盘焦点风险，按较高等级处理。首轮并行回归有一次滚轮尚未生效，保留失败记录，单独重跑和增加位移等待后的测试均已执行。

主控回执按实际派工返回转录，原始 CLI 调用与状态输出见运行证据包 commands/。平台未提供签名凭证或完整会话导出。

### [page-fix-93654f3daafe 的实际修改](reports/page-fix-93654f3daafe-changes.json)

| 编号 | 处理 | 回归依据 |
|---|---|---|
| I2 | 从已校验 SVG 根节点读取 viewBox 宽度，给无固定宽度的宽图设置 rem 最小宽度。等比高度和具名滚动容器保持不变。 | matrix.json 的 I2-I5。320/390 下右键移动 40px，原生 200% 移动 20px。320 下末端分别为 512 和 672px，390 下为 442 和 602px，无整页横溢。 |
| I3 | 仅重载后在首次 pageshow 布局完成时检查已聚焦的目录目标。若被页眉遮挡或越出视口，按其滚动边距复位。 | matrix.json 的 I3。相同序列下标题顶边为 80.80px，顶栏底边为 65px。主动上滚 900px 后换章节再返回，scrollY 保持在 13105px。另测 390/1440。 |
| I4 | 未带修饰键的同片段讲义点击复用展开、摘要聚焦及居中流程，并阻止原生二次跳转。 | matrix.json 的 I4。320/390/1440 下分别对页首和正文入口各按两次 Enter，每次摘要可见、空格立即收起，首次之后历史长度不变。 |
| I5 | 两图在 16px 根字号下最小宽度为 800 与 960px，图字至少为 17 与 16px。普通图与已有固定宽度的 SVG 保留原规则。 | matrix.json 的 I2-I5。320/390、480/481、767/768、1199/1200、1440、无 JS 和原生 200% 比对宽高、右键与末端位移和整页宽度。有足够空间时整图可见。合成测试另用 824 单位视框及普通图反例。 |
| I6 | 用 LDS 焦点宽度将目录链接及摘要的轮廓内移，并给摘要文字留出边距。 | matrix.json 的 I6 及 new-1440-menu/item/escape 截图。320/390/1440 的 Tab、首项、Esc 路径均有 2px 实线内环，位置在顶栏下方。 |
| I7 | 监听因原生禁用而失焦的工作台按钮，在本轮控件更新后仅当焦点回到 BODY 才转到可用邻近操作。保留原生 disabled。 | matrix.json 的 I7。320/390/1440 和 200% 下基线连按四次、倒退到初始、丁播放到界，焦点依次为上一步、下一步、上一步，滚动位置稳定。另以合成场景从初始自动播到末步。 |
| I8 | 用 LDS data-value-output 及描述关联展示可换行选值，原生表单复位与场景切换时重读完整选项。 | matrix.json 的 I8 与 new-font-selected 截图。依次选乙、均存在、均不存在，复位回暂不预测，场景不变，完整选值文本匹配，输出宽度均未超出 256px。 |
| I9 | 自动播放时分列播放动作和快照语义，显示暂停和复位提示。末步优先显示上一步与复位。 | matrix.json 的 I9。320/390/1440、200% 下实测步进、播放、暂停、终态和减少动效。播放显示自动播放 · 执行中，失败及成功终态均只提示返回上一步或复位。 |
| I10 | 按资源序号生成可见滚动说明，将具名、可聚焦的 pre 声明为 region，用 aria-describedby 关联。 | matrix.json 的 I10。320/390/1440、无 JS 与原生 200% 逐一展开，核对三份源码与原件行窗口及缩进，检查提示、命名、右键位移和末端位置。200% 时 scrollLeft 可达半像素，和整数宽度差的容差为 0.5 CSS px。 |

### [page-fix-2dd62a2f69ad 的实际修改](reports/page-fix-2dd62a2f69ad-changes.json)

| 编号 | 处理 | 回归依据 |
|---|---|---|
| I11 | 只改 templates/lesson/scripts/markdown-fragments.js 的正文标题恢复逻辑。以 replaceState 给每个已对齐条目记录目标和滚动值，pageshow 或 hashchange 后按实际 scroll-margin 和最大滚动范围校正。只有浏览器恢复到原对齐位置且标题已移位才重定位，保留主动滚动、焦点和原生历史。三宽下标题上沿为 80.58、80.70、192.75 px，均低于 65 px 页眉底边，目录与焦点为源码与证据，Tab 到来源索引。 | node tests/test_mbi_history.mjs --html PATH 在原页失败三项，在隔离输出通过六项。复跑 history.cjs，主动滚离 410 px 后返回的纵坐标与离开时一致，分别为 5219、4585、3202。补测同 hash 正文和讲义、滚离后刷新均通过。node scripts/smoke-markdown.mjs PATH 通过，含原生 200% 缩放。范围限离线 Chromium，本次为整改自检，另由独立构建及复审确认。 |

### [page-fix-1b5405923c9a 的实际修改](reports/page-fix-1b5405923c9a-changes.json)

| 编号 | 处理 | 回归依据 |
|---|---|---|
| I14 | page:templates/lesson/scripts/markdown-fragments.js restoreHeading。原逻辑只恢复普通章节滚动位置。把答案 H2 纳入已有按条目对齐的恢复路径。仅在命中已记住的标题且旧焦点仍在屏外、用户未转移焦点时，按需补 tabindex=-1，用 preventScroll 将 Tab 起点归还标题。讲义专用处理、原生滚动与无脚本路径保留。 | 临时预览三宽键盘、跨折叠和手动滚动原测试串行 9/9，通过 nav、traversal、end 及截图确认前进后 Tab 到时间线图，回到答案后 Tab 到讲义摘要。同 hash 讲义重开、用户转移焦点和手动滚离 410 px 均另测。无 fixture 的 C07 离线、无 JS、键盘及原生 200% 通过。修复只在 Chromium 实测，待独立构建和完整双审。 |

**末轮隔离试修** 以下改动仅用于副本。没有增加页面预算，未替换原构建版。试修前后测试与差异见运行证据包的 tasks/page-fix-80467ae60ef4/evidence/。

### [page-fix-80467ae60ef4 的实际修改](reports/page-fix-80467ae60ef4-changes.json)

| 编号 | 处理 | 回归依据 |
|---|---|---|
| I15 | 副本在鼠标、键盘、直接片段导航三种路径均还原到 3202，焦点在时间线图，Tab 进入图内滚动区，浏览器将 scrollY 调到 3157。320/390 宽度的复合路径分别恢复至 5219/4585，Tab 后不变。 | 两版均运行 roundtrip.cjs、forward.cjs 与 tests/test_mbi_history.mjs。三宽度的键盘、折叠和手动滚动历史共 9 例均符合原断言。对照 before/after 目录的 roundtrip.log、roundtrip-tab.png、forward.json 和记载坐标的 verify.log。 |
| I16 | 副本 320/390 的焦点改到源码与证据标题，上沿分别为 80.58/80.70 px。下一 Tab 都到来源索引，滚动位置维持 15469/13372。1440 下原本可见的讲义摘要仍保持焦点，上沿 99.75 px。 | 对照 before/after 的 forward.json 内 backAnswer、handoutTab、returnCode、afterCode 和 320-returnCode.png。两版 9 项历史测试均通过。试修版另跑真实 200% 缩放、离线、折叠和无 JS 冒烟测试及 npm test，退出码均为 0。 |

**I15** 混用历史导航、滚轮与键盘时，读者可能跳过正在阅读的图解和后文，需要重新定位。 现交付仍可重现。副本只处理中心命中可滚动图的情况。宽屏 Tab 后上移 45 px，焦点框上沿仍被顶栏遮住，侧边及下沿可辨。无 JS 两版均从 3192 跳到 7608。 本轮仅限副本试修，页面整改预算已满。未将试修应用到交付输入或页面。 后续获准整改时按可读区域选择图，并核对顶栏下的完整焦点框。回归不同滚动深度、短视口、无 JS 和读者主动改焦，再独立重建、复验。

**I16** 窄屏键盘读者在再次前进到源码时暂时看不到焦点位置。下一次 Tab 仍能到达来源索引。 现交付仍可重现。试修只处理完全遮挡，未覆盖部分被遮挡或复杂浮层叠加时的焦点可见性。 页面整改预算已满，末轮仅留副本试修证据。交付文件保留原逻辑。 后续获准整改时用实际顶栏边界判定遮挡，保留可见焦点和读者选择。追加前进后的焦点框、下一 Tab、宽屏和缩放断言，经独立重建和复验后再采用。

### 跟踪结果

**I1** P3 · 建议暂缓，留待后续教学修订。可在133行说明这是看完首轮报告后的判断。复验时先只展示初态，允许保留未知，再展示1/0，要求指出记录冲突且真实结果仍待核。

**I2** P1 · 独立复验已修复。在宽图渲染时为只有 viewBox 的 SVG 设置可读内在宽度，如按本例 800、960 输出 img 宽，保留等比高度和局部 overflow。320、390 和原生 200% 分别对两图断言区域有溢出、按右键 scrollLeft 增长、图字可读且页面不溢出。

**I3** P2 · 独立复验已修复。当刷新恢复的焦点就是目标且布局变化使其离屏时，按标题偏移恢复到可见位置。复验同序列，确认焦点在顶栏下，另核读者主动滚离后的历史恢复不被强制重置。

**I4** P2 · 独立复验已修复。同片段重复激活也应执行展开及 summary 聚焦和可见定位，不新增多余历史。320、1440 以页首与正文入口各开关两次，复验每次焦点可见且 空格 可立即收起。

**I5** P1 · 独立复验已修复。由构建层为两图分别设可读最小宽度，例如 50rem 和 60rem，保留带名称的局部滚动及等价文字。320/390、断点与原生 200% 下，键盘能横移至末端，节点、箭头、毫秒和计数清晰且整页不横滚。

**I6** P1 · 独立复验已修复。给目录控件做内焦点环或预留轮廓空间。1440、320/390 重走 Tab 到摘要、首项、Esc，展开收起均能完整辨认焦点且不被页眉盖住。

**I7** P1 · 独立复验已修复。在禁用当前焦点前转移到就近可用操作，或以可聚焦的语义禁用并阻断操作。320/1440 与原生 200% 均复验手动、自动到界及倒退，不失焦也不跳页。

**I8** P1 · 独立复验已修复。按 LDS 选择框约定同步呈现可换行完整选值。相同字号、视口逐选乙及存在和不存在两项，收合后能直接区分，复位也更新。

**I9** P2 · 独立复验已修复。区分播放行为与证据状态，反馈随步数和可用操作更新。320/1440 复验丁步进、播放、暂停和终态，状态无重复，反馈只列可用动作。

**I10** P2 · 独立复验已修复。构建时复用具名局部滚动区域及提示并用 aria-describedby 关联。320、390、1440 及无 JS 展开三份，提示可读，方向键能看全行尾，缩进及行号范围完整。

**I11** P2 · 独立复验已修复。按历史条目保留目标原先是否对齐及折叠布局信息。当返回重新打开了上方答案、前进到原对齐条目后目标已离屏时，依实际页眉偏移恢复可见目标。运行 node evidence/history.cjs，三宽 forward 目标须可见、目录为源码，普通往返及手动滚离410后返回应不变。

**I12** P3 · 建议暂缓，留待后续教学修订。呈现层可在题干已有相同前缀时省去重复后缀。320 和 1440 重看三处摘要，每项保留一次编号并确认展开行号范围不变。

**I13** P3 · 已并入 I14 处理。可在历史恢复到已对齐、可见的折叠标题且原焦点离屏时，对相应 summary 使用 focus({preventScroll:true})。复测 node evidence/supp.cjs，确认下一次 Tab 能到讲义，手动滚离 410px 的位置不变。

**I14** P2 · 独立复验已修复。对历史恢复且标题已对齐、旧章焦点仍在屏外的情形，恢复可聚焦目标并preventScroll，答案可用tabindex=-1。保留手动滚离与用户已转移的焦点。运行node nav.cjs和node traversal.cjs，三宽前进后Tab须到时间线图，返回答案后Tab须到讲义摘要；复跑历史脚本确认滚离410不变。

**I15** P2 · 原始残留记录，主控按仲裁阻断。可在历史恢复后仅当旧焦点离屏且读者未移动焦点、视窗内有当前图时，以 preventScroll 恢复相邻阅读起点。复跑 roundtrip.cjs，保持3202且 Tab 在图附近，并回归普通阅读。

**I16** P2 · 待处理。历史恢复可将完全处在实际顶栏下的旧焦点视为离屏。运行 forward.cjs，源码标题可见且焦点可辨，下一 Tab 仍到来源索引。

前几轮的页面整改任务包曾列入超出呈现职责的可写路径。实际提交限于模板和新增回归，未改动既有校验器、正式索引或历史复核。第 3 轮另限单个片段脚本。随后的独立工程整改将页面写权限定为 7 个呈现源文件，重新构建并独立验收。

## 公共行为对照

以下 40 项是封存前的共同基线。追加试修上限与止险恢复检查后，两仓各 44 项的结果及后续按变更范围复跑的 7 项见[双仓对照](dual.md)和[原始日志](final-regression/outputs.zip)。

封存前的双仓基线各 40 项 CLI 测试共五组，公共 14 项、恢复 7 项、重试 8 项、预算边界 3 项、残留与补证 8 项。五组轨迹分别为 327、80、206、58、146 行，各仓合计 817 行。[公共输入与逐组摘要](regression/modern-backend-infrastructure-parity.json)可用于复核结果。

[命令轨迹对照](regression/comparison.json) · [本仓测试日志](regression/modern-backend-infrastructure.log) · [原生产规则回归](regression/modern-backend-infrastructure-check.log)

下表为隔离夹具执行本地 CLI 的命令数，逐条比较退出码、各状态轴、轮次和下个角色。真实课程验收以独立报告为准。

| 行为 | MAR | MBI | 比较 |
|---|---:|---:|---|
| 01 双审通过后自动推进 | 21 | 21 | 一致 |
| 02 P0/P1 禁止放行 | 22 | 22 | 一致 |
| 03 整改后更换两席复审 | 9 | 9 | 一致 |
| 04 独立预算与超限阻断 | 32 | 32 | 一致 |
| 05 正文变更清除旧审查 | 15 | 15 | 一致 |
| 06 构建资源变化保留内容结论 | 36 | 36 | 一致 |
| 07 失败和不确定输出保留旧产物 | 33 | 33 | 一致 |
| 08 浏览器实测缺失禁止 Verified | 60 | 60 | 一致 |
| 09 中断后从断点恢复 | 13 | 13 | 一致 |
| 10 重复执行保持幂等 | 19 | 19 | 一致 |
| 11 未验证、漏项及错版证据拒收 | 30 | 30 | 一致 |
| 12 共同场景状态转换 | 20 | 20 | 一致 |
| 13 单仓故障隔离 | 15 | 15 | 一致 |
| 14 阻止发布和正式区变化 | 2 | 2 | 一致 |

另见[控制器对照范围](regression/coverage.md)和[逐例结果](regression/modern-backend-infrastructure.cases.txt)。生产规范自身的检查与控制器执行分开核算。

[断点与恢复](regression/modern-backend-infrastructure.recovery.log) · [拒收与重试](regression/modern-backend-infrastructure.retry.log) · [预算边界](regression/modern-backend-infrastructure.budget.log) · [残留与补证](regression/modern-backend-infrastructure.followup.log) · [契约控制器](regression/modern-backend-infrastructure.cases.log)

## 执行与复核

在有子 Agent 能力的 Codex 会话中，可以直接下达以下指令。

> 请作为唯一主控，按 docs/production/controller.md 和 mbi-cli.md 对 01A 从现有 Markdown 恢复隔离预览。保持当前 3/3 阻断，不能重置预算或使用试修副本替换本件。使用本次授权和仓外运行根，逐项派发全新空上下文席位，按真实回执和证据推进到 Verified 交付。缺证时按契约阻断，不发布、不调度。

现有运行名为 `mbi-20261214`。核对证据包可用 `sha256sum -c SHA256SUMS`（在本目录执行）。续跑原运行需要恢复同版仓库、记录根和工具路径。授权仅限本次任务。

## 自动化边界

脚本校验证据、执行构建并生成下一任务。独立派工、实际阅读、看图和根因判断依赖 Codex 主控与全新子 Agent。无单独常驻执行器。未做第二个全新主控从头复现，未执行正式发布或定时生产。

回归目录的文本日志已清除行末空白。原始日志在证据包 raw-logs/，运行回执与截图保持原字节。

## 独立复核

开工与中间版本的阻断以各自提交为限。修复、实测和最终判断请按报告中的版本与复验结果核对。

- [automation](audit/automation.md)
- [blank-recheck](audit/blank-recheck.md)
- [engineering](audit/engineering.md)
- [gates-final-recheck](audit/gates-final-recheck.md)
- [mbi-engineering-review](audit/mbi-engineering-review.md)
- [mbi-focus-adjudication](audit/mbi-focus-adjudication.md)
- [mbi-recheck](audit/mbi-recheck.md)
- [parity](audit/parity.md)
- [retry-recheck](audit/retry-recheck.md)
- [review-recheck](audit/review-recheck.md)
- [scope-recheck](audit/scope-recheck.md)
- [tool-recheck](audit/tool-recheck.md)
- [trial-recheck](audit/trial-recheck.md)

## 完整证据下载

请把[运行证据](evidence.zip)和以下截图包解压到同一个目录。各文件保留封存路径。正式入口和发布进度保持不变。

- [截图 1](screenshots-01.zip) 共 378 张，29.8 MiB
- [截图 2](screenshots-02.zip) 共 386 张，29.8 MiB
- [截图 3](screenshots-03.zip) 共 390 张，29.8 MiB
- [截图 4](screenshots-04.zip) 共 354 张，29.6 MiB
- [截图 5](screenshots-05.zip) 共 222 张，29.5 MiB
- [截图 6](screenshots-06.zip) 共 292 张，27.7 MiB

双仓对照与最终交付独审在两仓证据封存后生成，和本页最新索引一同列入 SHA256SUMS。证据包内 README 保留封存时的版本。

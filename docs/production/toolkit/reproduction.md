# 01B 固定候选四组复现

仅记录 [M1-05 #31](https://github.com/linko-zhao/modern-backend-infrastructure/issues/31) 的隔离构建和静态核对。[#29](https://github.com/linko-zhao/modern-backend-infrastructure/issues/29) 与 [#30](https://github.com/linko-zhao/modern-backend-infrastructure/issues/30) 两个前置 Issue 已关闭，对应的 [PR #36](https://github.com/linko-zhao/modern-backend-infrastructure/pull/36) 与 [PR #37](https://github.com/linko-zhao/modern-backend-infrastructure/pull/37) 已合并。本次显式调用 Learning Toolkit 1.0.0，生产默认入口仍为 legacy，课程未发布。

每组独立构建两次。八次 check、八次 build、八次外层运行与八次原位 verify 均退出 0，CLI 诊断为空。两轮各 77 件、3,314,905 字节，同组相对路径、长度和 SHA-256 逐件一致。与[正式验收的 77 件参照](verification-matrix.md)一致。试产版 HTML 不作字节基线。

|选择|形态|每轮件数|每轮字节|首跑 runId|复跑 runId|
|---|---|---:|---:|---|---|
|Plain|single|1|409,723|`a67f11e5-d749-43db-bf43-1f68dd01f1fb`|`e73b2d2b-5bab-4392-9c42-7245d3d8e765`|
|Plain|directory|37|503,069|`01b913cb-41e7-46dd-ae69-02a8a8164448`|`ecd5e54f-0c72-402b-a807-6d4319de5db2`|
|Enhanced|single|1|1,154,316|`2f9ba68b-86db-4674-99d9-2733b9f15031`|`94b898e5-7a41-4000-aaa5-3d68408a61e5`|
|Enhanced|directory|38|1,247,797|`d4b80595-caf8-4e27-a6e8-33997bf2d2d6`|`b7fa234f-6a71-49f1-9d02-471f6bc69ff3`|

**主预览**选 Enhanced 单文件首跑，入口为该次运行目录下的 `product/lesson.html`，SHA-256 为 `c423915f700b3e608c4da87c9f331485f07b4ccf61630b656ba26d8dd80b50d9`。复跑保留相同的独立副本。目录版从 `product/lesson/index.html` 进入，保留整棵目录和隐藏清单。

[机器索引](reproduction.json) 给出四个 buildId、八个 runId、同组 peer、原码、入口、逐件清单和交接摘要。仓内只新增本文和机器索引。原始证据和预览不在 GitHub，授权复验者从主控取得仓外运行根、失败根及配套核验记录。

## 来源与身份

- 隔离副本为 SHA-256 格式，运行时的 `Local.head` 和索引的 `commit` 均为 `34808ac2f74b57050631084e3536055d0cec1d3cbdd7e4d273122de08cd5f199`。`origin.baseCommit` 仍是 01A 历史起点 `3672bdedd06860b6efdc70f0aec021a6d1dceacab485f6f3d0ac3a6ae581ebfd`。
- 从教学提交 `d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b` 读取 `content/01B/`。固定 [Draft #25](https://github.com/linko-zhao/modern-backend-infrastructure/pull/25) 记录头 `0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137`，另读[历史指针](https://github.com/linko-zhao/modern-backend-infrastructure/blob/0a0b525740eaf89c1c5f01e13e4c2accc88e0fcedb328bf8a6284568264d6137/docs/acceptance/01B/toolkit-38.md)、同目录的 inputs.sha256、candidate.json 和研究实验依据。不得跟随候选分支换样。
- **V03** 两棵输入树的路径、模式、字节与清单逐件相符。33/33 件共 177,820 字节，含正文、配置、attachments 2 件、evidence 19 件、snippets 8 件、workbench 2 件。每次从 Git 取只读副本，前后清单一致。`inputDigest` 为 `1b7f1acb6c127256c0580da58388002a98a97225d60d29bedda4a5ac3ddf4da3`。两份研究实验说明和七份 labs 原件只计入历史 42 件教学快照，复算 `candidateId` 为 `bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9`。两种身份按[公共契约 C06](integration-contract.md)分开。
- 依[独立安装说明](../../../tools/learning-toolkit/README.md)复用已按锁离线安装的项目，重核正式 v1.0.0 五件、包内 31 件和实装、295 个依赖条目的版本和归档、[正式作者规范 1.0](../../../tools/learning-toolkit/authoring/learning-toolkit-authoring-1.0.md)。发行提交 `9ee87a14b3520d634dbe05f6358d142b86d62bf069e69be00cb8f460b77d413a`，规范 SHA-256 为 `a46230ed7483abb2146af9597a009d857147436f3c167f1825294fc28db91707`，与包内及独立发行件逐字节一致。三锁与适配器摘要如下。

|文件|SHA-256|
|---|---|
|`package-lock.json`|`bfa11e92a780a5cfe16b2fca6fff504b0e445aa0c80310dd2d21ac7bb55ae60e`|
|`package.json`|`8cfc920d05db188f1470be96fc3b9974ab180f9889e8859fa75fdc1323a951c1`|
|`toolkit.lock.json`|`e56653c6fe445afbef4c7adf7786d7deb6368acfd3808204a3bf148dc6273930`|
|`scripts/toolkit_adapter.py`|`a0f496ddc748501d2e9e99faba18dfca0347dac926c1a83d72699eca6c57de03`|

运行于 Debian 13 x86_64，Python 3.12.14、Node 22.13.0、npm 10.9.2、CLI 1.0.0、LDS 0.3.0、Mermaid CLI 12.2.0、Puppeteer 25.19.0、Chrome Headless Shell 158.0.8127.88、fonts-noto-cjk 1:20240730+repack1-1，C.UTF-8、UTC。准备期首次断网安装因命名空间映射只读而未启动安装，获准在可用环境复试成功。本轮构建前空白页探测首次因受限命令环境无法初始化 Chrome 沙箱而失败，改用经批准的普通用户执行环境复测成功。两次初败均保留日志，未产生候选构建。八次正式运行均启用浏览器沙箱并通过本地探测。

## 静态对照

- **V04** 两种 Plain 均冻结全套输入，check 与 build 均省略 `--render`。按 Markdown 语法树顺序对照 30 个标题、105 个段落（含列表）、71 个表格单元和 8 段代码，214 处文字逐项相同。另核两幅图的位置。保留预测与三份删节记录、两批复核步骤、理解验收、参考答案与教师样卡、讲义、源码与证据。无需工作台即可依正文和诊断卡完成练习。
- **V05** 两种 Enhanced 均显式传 `--render source/render.json`。折叠目标为本课讲义、参考答案、源码与证据。20 个文件预览和 1 个工作台分别绑定原有链接，逐件静态比对预览原文与工作台的数据、脚本和样式。四组均逐项对照相同正文，Plain 无上述增强。保留本次准备期的独立 CLI 合成夹具。单页与目录各自对照无配置和旁置损坏配置，不传参时 check、build 均为 0 且同形态清单相同。显式将同一链接同时绑定预览和工作台，独立执行 check、build 均为 1，诊断 `BINDING_CONFLICT`，无产物。负例仅验证配置行为。
- **V06** 单页内嵌样式、脚本、图与下载数据。目录版核相对引用，逐件复算 `.learning-toolkit.json` 的 format 和 files，外层清单再计入其自身。四组均核 29 项目录顺序和片段目标、正文 4 个页内链接、12 条主动访问的 HTTPS 链接。两幅 Mermaid 静态 SVG 的流程与时序标签和图源相符，跨形态字节相同。29 个下载链接逐项核对建议名与 data URI 解码后的字节，目录版另按 `data-asset` 核 assets/files 副本，两处均与原件一致。未实际点击或访问外链。
- **V07** 首跑复现项为 skipped，等待同组复跑。复跑以首跑 UUID 为 peer，复现项为 pass、equal 为 true、差异为空。候选身份、输入摘要、实测 runtime 和同组 buildId 一致，八个 UUID 互异。分别核对原始 build 输出位置等于该轮绝对暂存目标，提升后按 product 相对清单复算。两轮路径前缀、运行时刻和临时缓存位置不计入配方或产物比较。

**核对脚本修正。** 目录版初查时，仓外脚本假设下载链接的 href 直接指向相对文件，遇到内嵌数据时断言失败。查明 HTML 同时提供 data URI 和 `data-asset` 后，分别核对两份字节与冻结原件，再对所有组合重验。只修正仓外检查，未修改候选、构建工具、产物或封存证据。

## 授权复验

按[取证说明](evidence.md)准备同一隔离基线及完整历史对象、三锁、实装、干净 HOME、独占缓存、受信只读投影与获准的 Cloud 预览位置。运行根和失败根必须是不同的仓外独占目录。每次真实构建前后由主控单独核实远端。以下命令展示单组参数，从仓根执行，按表选择 single 或 directory，仅 Enhanced 保留 `--enhanced`。首跑成功、保护核验通过并封存后，以该组实际 UUID 设置 FIRST_UUID。

```bash
export GIT_OPTIONAL_LOCKS=0
python3 -B scripts/toolkit_evidence.py build --mode single --enhanced
python3 -B scripts/toolkit_evidence.py build --mode single --enhanced --peer "$FIRST_UUID"
```

04 调用[03 适配器](adapter.md)，每次新建 `R=$TOOLKIT_RUN_ROOT/<runId>`，按序调用实装公开 CLI 的 `--version`、`--help`、`check`、`build`。后两项从 R 读取 `source/content.md`，资源根为 source，均带模式与 `--json`，build 另带 `-o stage/lesson.html` 或 `-o stage/lesson`。03 复核后无覆盖提升，04 重新枚举并回读。换机重跑必须新建 UUID，保留失败原件，禁止改动封存记录。

1. 原位查同 UUID 的失败根与外层标准错误。本轮无失败根记录。用独立保管的 SHA-256 和索引的 handoffSha256 核对 `R/handoff.json` 原字节，再复算其中 control、evidence 的 35 项清单及摘要。按原位置、原环境对每个 UUID 执行 `python3 -B scripts/toolkit_evidence.py verify --run "$RUN_UUID"`。
2. 从 `R/control/` 读 manifest、request.json、call.json、result.json、适配器双流与前后见证。从 `R/evidence/` 核 environment、inputs、check、build、outputs、reproducibility、protected-paths 七份 JSON 和 commands 下 001–004 元数据及原始流。索引 entry 相对 R，files 的 path 相对 `R/product/`，inventoryDigest 按 C06 求 H(files)。
3. 主控私下交接每轮外层调用、起止时刻、独立摘要与远端前后记录。在核验记录根查 `calls/<标签>/` 及 `remote/<标签>/before`、`remote/<标签>/after`。标签由模式、增强选择和轮次组成，例如 `single-enhanced-1`。安装与配置负例日志、静态对照表另随仓外核验记录交接。

## 保护与限度

每轮 03、04 各自核对全仓前后快照。除根 .git 外核对 37,120 个条目，扫描覆盖忽略项、链接与空目录。36 项监看中 7 项缺席。HEAD、全部本地引用、索引与状态原流、条目及缺席集合一致。04 的 changes、entryDiff 均为空。远端逐次核 main、#25 的草稿状态、基分支和固定头、归档与冻结引用。外部另核取档树、记录树和指定 Cloud 预览 `preview.html` 的缺席证明。候选、01A 冻结版、32 周 A/B/C 与 K 映射、实验拓扑、依赖和进度未变，正式目录仍为 0/96。

按已合并的[方案 C](domain-boundaries.md)核对唯一历史个人任务的退役决定与两端静态见证。未查询或操作调度，未核实平台删除或写权撤销，不访问个人设备。

本记录仅限 M1-05。历史 F01（P2）及窄屏表格提示（P3）留给 [#32](https://github.com/linko-zhao/modern-backend-infrastructure/issues/32) 独立复验。未执行 V08–16 的离线移动、页面交互、视觉、下载实测、故障和回退验收，未签署 T、D 或 L1/L2/L3 专业结论，未重跑实机。legacy 仍为默认，未发布，未进入 M1-06 或作出 M2 准入决定。

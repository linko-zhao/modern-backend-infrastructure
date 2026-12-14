# Markdown 内容进度

| 课号 | 内容状态 | 所有者复核 | 工程实验 |
|---|---|---|---|
| [02B · 订单读取证](02B/content.md) | Content Ready（[独立复审通过](02B/review.md)）；未发布 | 教学深度及可读性复核通过 | Redis 局部 L2：既有 CI 归档；完整订单读链路 L3：未运行 |

此表只汇总 Markdown；每课实际生命周期见 `lesson-source.json`。正式发布唯一依据是 [index.html](../index.html) 的 `published-lessons`；本表不替代正式清单，也不让 Draft 或 Reviewed 抵扣未满足的前置。内容就绪、真实工程证据和正式发布分别核对。

## 现行入口：仓库内编写与阅读复核

只需 Git、Python 3 和能打开本地文件的 Markdown 预览；无需安装 Learning Toolkit、读取 Profile 或执行外部 Validator、批准命令。[02B](02B/content.md) 是已验收的格式与教学示例，不是待改写的工作区。

### 1. 选题与范围

1. 读取最新 main 的 [index.html](../index.html)、本表、[AGENT.md](../AGENT.md)、[课程总规格](../curriculum-spec.md)、[课程路线](../curriculum-roadmap.md)、[知识地图](../knowledge-map.md)、[lesson-spec.md](../lesson-spec.md) 和 [研究来源](../research-sources.md)。视觉构建另读 [design.md](../design.md) V2.1；Markdown 阶段不执行 HTML 构建。
2. 仅处理任务明确授权的课程。按路线和 A/B/C 节奏选择最早尚无 `content/<课号>/`、未在 `published-lessons` 发布且前置满足的课程；同时核对统一订单系统、前后 K 节点和当周 L1/L2/L3 边界。有冲突就停止，不跳课。
3. 记录起始提交用于最后比对，并用现有只读检查固定发布基线；当前应仍为正式 4/96，02B 不在正式清单。把输出的 SHA 写入工作记录；换 shell 后据此恢复 `BASE`：

```sh
BASE=$(git rev-parse HEAD)
printf 'Release baseline: %s\n' "$BASE"
python3 -B scripts/test-release-index.py
```

### 2. 编写 Draft

1. 在 `content/<课号>/` 编写 `lesson-source.json`、`content.md`、`sources.json`，沿用 [02B 元数据](02B/lesson-source.json) 的 Source v1 内容字段和 [MBI 扩展](../extensions/mbi.schema.json)。Draft 使用 `status: draft`。新课的仓库内审查用 `review.md` 和候选 Git 提交绑定；02B 的 `review` / `review.json` 是历史 Source v1 绑定，不复制到新候选。
2. 按 AGENT 的 S1–S6 和 lesson-spec 的七段职责写作，保留 A/B/C 分工、订单系统定位、独立讲义、预测、理解验收及答案分隔。正文和讲义都要能独立阅读，不能用链接或附件替代核心因果解释。
3. 在 `sources.json` 为关键技术主张记录固定 URL、revision、path、读取日期和 verification；在 `resources` 声明正文使用的本地证据或附件，仓库相对路径与 `source_ids` 必须对应。历史记录标 L2，未运行的完整链路标 L3 未验证，模型不冒充实测。
4. 把实际阅读、执行和未执行项写入工作记录。失败或核心来源缺失时保留 Draft，不推进状态。

### 3. 本地核对

在仓库根目录设置 `LESSON=content/<课号>`，例如 `LESSON=content/02B`：

```sh
python3 -m json.tool "$LESSON/lesson-source.json" >/dev/null
python3 -m json.tool "$LESSON/sources.json" >/dev/null
git diff --check
```

再完成以下人工核对；它们不需要额外安装工具：

- **本地链接**：用 Markdown 预览逐个打开正文、独立讲义和审查报告中的相对链接；文件链接可在该 Markdown 所在目录用 `test -f "$path"` 复核，其中 `path` 是去掉 `#` 后缀的相对文件路径，链接锚点还要确认目标标题或锚点存在。外部 URL 是主动查证入口，不得成为本地正文的阅读依赖。
- **来源**：逐条读取 `sources.json`，确认 ID 唯一，正文关键主张能对应到固定 revision/path；抽查原文、分支和配置条件。`pending`、只读测试和已执行测试分开记录，无法读取的核心来源是审查阻塞项。
- **附件**：对 `lesson-source.json` 的每个 `resources[].path` 在仓库根目录把路径赋给 `path`，执行 `test -f "$path"` 并打开核对；确认其 `source_ids` 均存在于 `sources.json`，正文引用的窗口、版本、指标、分母与原件一致，缺资源即停止。
- **发布隔离**：再次运行发布检查，并与起始提交比较受保护路径；两条命令都必须通过且 diff 不得有输出。新增或替换正式 HTML 后即使发布检查仍通过，也不得交付：

```sh
python3 -B scripts/test-release-index.py
git diff --exit-code "$BASE" -- index.html lessons .github/workflows
```

### 4. 独立阅读复核与所有者复核

1. 将 Draft 提交到当前分支，用 `git rev-parse HEAD` 固定候选 SHA。由未参与写作的独立上下文读取该提交的完整正文和独立讲义，打开全部本地链接、来源及附件，按 T01–T11、T13–T14 给出通过、失败、不适用或未验证及定位。T12 的 HTML/浏览器项在 Markdown 阶段记为延期，不得写成已通过。
2. 将候选 SHA、结果、实际执行命令、证据边界和未验证项写入 `content/<课号>/review.md`。作者修改正文、来源、元数据或附件后必须产生新候选提交，独立审查者重读受影响内容并更新报告；独立审查不代替所有者复核，也不发布课程。
3. 本地核对和独立审查均通过后，在后续提交中把元数据及本表记为 Reviewed，并在本表链接 `review.md`。[02B review.json](02B/review.json) 的 Source v1 摘要继续作为历史绑定保留；新课不以 Python 通用 JSON 序列化冒充 RFC 8785。未来若需新的 Source v1 兼容绑定，另行选用经过验证的 RFC 8785 实现，不是当前仓库内复核的前置。
4. 所有者再从读者视角复核教学深度、可读性和未验证边界，通过后才记为 Content Ready；状态变更不需要外部批准命令。任何正文、来源、元数据教学字段或资源变化都需要新候选提交和受影响内容的重新审查，单纯推进生命周期状态不伪造新的内容审查。
5. 交付前执行 AGENT 的 S8，记录 T01–T14 的实际结果和未执行项。内容就绪不等于 L3 完成或正式发布；不生成 HTML、不改正式清单或历史课程、不恢复日更。目录继续使用 `content/<课号>/`，迁移由后续任务负责。

## 历史复现入口与剩余 Toolkit 引用

[02B 接入验收记录](../docs/markdown/02b-acceptance.md)保留 #18 的固定 SHA、安装/校验命令、负例和原始结果；这些命令只用于历史复现。以下引用有意保留，均不是现行写作或 CI 的前置：

| 位置 | 保留用途 |
|---|---|
| [learning.yaml](../learning.yaml)、[固定锁](../toolkit/learning-toolkit.lock.json) | #18 原 Profile 和 Toolkit alpha.1 身份；用于回读、历史复现及未来重新评估，锁文件不修改 |
| [02B 独立复审](02B/review.md)、[候选绑定](02B/review.json)、[首轮审查](../docs/markdown/02b-review/review.md) | 已审 Markdown 的来源、独立审查、候选摘要和所有者复核依据；保持原记录可追溯 |
| [02B 接入验收](../docs/markdown/02b-acceptance.md) 及历史审查中的 Toolkit 命令 | 仅描述当时实际执行的 alpha.1 流程，不是当前操作步骤 |
| [.gitignore](../.gitignore) 的 Toolkit 条目 | 防止历史复现时产生本地安装、技能副本、锁和事务文件；不触发安装 |

现有 GitHub Actions [模板检查](../.github/workflows/lesson-template-check.yml) 和 [02A 证据探针](../.github/workflows/02a-evidence-probe.yml) 均不读取 `learning.yaml`、不安装 Toolkit，也不调用其 Validator。Markdown 的来源核查、独立阅读复核和所有者复核是明确的人工门槛，不能由这些 CI 检查替代。

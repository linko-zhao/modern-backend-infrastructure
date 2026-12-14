# 历史课件归档 · 2026-12-14

## 固定基线与读取方式

- 开工 `main`：[`8f80311c82e3cf4c59e9814627e628f0f79460e8b06f87f9084fc2d59981d615`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/8f80311c82e3cf4c59e9814627e628f0f79460e8b06f87f9084fc2d59981d615)。
- 本目录是该提交的完整 `git archive` 快照；**原路径映射就是本目录下的相同相对路径**。`baseline-sha256.txt` 固定每个基线文件的 SHA-256；`ARCHIVE.md` 和哈希清单是归档导航新增文件，不属于基线内容。
- [旧课程目录](index.html)保留当时 4/96 的发布事实，不代表当前进度。当前课程入口是仓库根的 `index.html`。
- 固定 Git 读取入口：`https://github.com/linko-zhao/modern-backend-infrastructure/blob/8f80311c82e3cf4c59e9814627e628f0f79460e8b06f87f9084fc2d59981d615/<原路径>`。
- 复跑历史命令时先 `cd archive/2026-12-14`。不要在本快照直接开发新课；需要干净副本时执行 `git archive 8f80311c82e3cf4c59e9814627e628f0f79460e8b06f87f9084fc2d59981d615 | tar -x -C <空目录>`。

## 课件与发布状态

| 原路径 | 内容与依赖 | 基线发布状态 | 归档入口 |
|---|---|---|---|
| `lessons/week-01/01a.html` | 正式 V1 01A；自包含 HTML；W01 订单实验与历史模型回归 | 已发布，旧进度第 1/96 课 | [01A](lessons/week-01/01a.html) |
| `lessons/week-01/01b.html` | 正式 V1 01B；内嵌 `labs/week-01/` 实验原件 | 已发布 | [01B](lessons/week-01/01b.html) |
| `lessons/week-01/01c.html` | 正式 V1 01C；统一订单与重试模型 | 已发布 | [01C](lessons/week-01/01c.html) |
| `lessons/week-02/02a.html` | 正式 V1 02A；旧队列模型与回归证据 | 已发布，旧进度合计 4/96 | [02A V1](lessons/week-02/02a.html) |
| `samples/v2/week-02/02a.html`、`02a-source/` | 02A V2/V2.1 独立 HTML、手写源、生成片段、模型与 `prepare.py`；依赖 `docs/v2/02a/`、公共 builder/模板 | 非正式预览；#9、#13 已验收；不计入 4/96 | [02A V2.1](samples/v2/week-02/02a.html) · [源说明](samples/v2/week-02/02a-source/README.md) |
| `samples/v2/template-demo/` | 合成模板输入、模型与生成 HTML；当前根目录原位保留同一夹具供 builder 回归，本快照固定其基线，无真实课程结论 | 非正式验证产物；不计入发布 | [归档 template-demo](samples/v2/template-demo/index.html) · 当前 `samples/v2/template-demo/` |
| `content/02B/` | 02B Source v1 正文、来源、资源声明、独立复审与候选绑定；四项资源指向同快照的 `docs/v2/02a/evidence/` | **Content Ready、未发布**；所有者复核通过；完整订单读链路 L3 未运行 | [正文](content/02B/content.md) · [复审](content/02B/review.md) |
| `docs/markdown/02b-*` | #18 Toolkit 接入验收、首轮 blocked 审查及后续通过记录；依赖 `learning.yaml` 与原锁 | 历史审查记录，不是独立发布课 | [接入验收](docs/markdown/02b-acceptance.md) · [首轮审查](docs/markdown/02b-review/review.md) |
| `week-01-design.md` | V1 首周设计与实验判据；新 01A 只作历史参考 | 设计资料，不是独立发布课 | [第一周设计](week-01-design.md) |

### 世代固定引用

- **02A/template-demo V2（#9）**：提交 [`ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d)。固定读取 [02A HTML](https://github.com/linko-zhao/modern-backend-infrastructure/blob/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d/samples/v2/week-02/02a.html)、[02a-source](https://github.com/linko-zhao/modern-backend-infrastructure/tree/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d/samples/v2/week-02/02a-source)、[template-demo](https://github.com/linko-zhao/modern-backend-infrastructure/tree/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d/samples/v2/template-demo)、[builder](https://github.com/linko-zhao/modern-backend-infrastructure/blob/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d/scripts/build-lesson.mjs) 与 [公共模板](https://github.com/linko-zhao/modern-backend-infrastructure/tree/ffdd31fec22e3df12a13e03b4a29be713bb2434c5a51a19c9719f9a9178d0e0d/templates/lesson)。
- **02A/template-demo V2.1（#13 后基线）**：本目录完整快照及 `8f80311c…` 固定基线；直接入口见上表。V2 与 V2.1 不合并伪装成同一字节版本。

## 发布、验收与实验原件

| 原路径 | 保留内容与当时状态 |
|---|---|
| `index.html`、`content/STATUS.md` | 旧正式 manifest **4/96**、02A V2 预览入口、02B **Content Ready 未发布**；新轮进度不继承这些计数 |
| `docs/v2/upgrade-report.md`、`docs/v2/release-check.json` | #9 V2 验收与发布边界 |
| `docs/v2/acceptance-v2.1/` | #13 综合验收、真实 Chromium 截图/日志、失败记录、确定性构建哈希及当时 4/96 基线 |
| `docs/v2/audit/`、`navigation/`、`reading-layout/`、`workbench/` | V1 审计、模型回归、设计 token 检查及 #10–#16 原始记录；失败截图和 blocked 记录均保留 |
| `docs/v2/02a/evidence/` | L1/L2/L3 口径、Redis CI run `47611386275` 原件、Valkey 公开案例、复算与探针；完整订单链路 L3 仍未运行 |
| `learning.yaml`、`toolkit/learning-toolkit.lock.json` | #18 历史 Profile 与 Toolkit alpha.1 固定锁；只供复现/复评，当前流程不读取 |
| `labs/week-01/` | 统一 Go 订单实验原件。当前根目录继续保留同一资源供新 W01 使用；本快照另存基线副本以维持旧链接和复跑 |
| `templates/lesson/`、`scripts/`、`extensions/`、课程规范 | 当前根目录继续保留通用 builder、模板、校验、订单模型接口、A/B/C、知识地图与证据契约；本快照保存其基线版本供旧课复跑 |

关键记录：[V2 升级报告](docs/v2/upgrade-report.md) · [V2.1 综合验收](docs/v2/acceptance-v2.1/README.md) · [V1 基线审计](docs/v2/audit/baseline-audit.md) · [02A 证据说明](docs/v2/02a/evidence/README.md) · [02B 内容状态](content/STATUS.md)。

## 旧 URL 与兼容入口

当前树在原路径保留即时跳转页和无 JavaScript 回退链接；02A 兼容入口用内嵌脚本把 `#redis`、`#experiment` 等片段带到归档页，禁用 JavaScript 时仍可打开课件首页。归档文件本身不改写。新 01A 日后占用 `lessons/week-01/01a.html` 时，以下永久归档地址仍可用。

| 旧路径 | 当前兼容目标 |
|---|---|
| `lessons/week-01/01a.html` | `archive/2026-12-14/lessons/week-01/01a.html` |
| `lessons/week-01/01b.html` | `archive/2026-12-14/lessons/week-01/01b.html` |
| `lessons/week-01/01c.html` | `archive/2026-12-14/lessons/week-01/01c.html` |
| `lessons/week-02/02a.html` | `archive/2026-12-14/lessons/week-02/02a.html` |
| `samples/v2/week-02/02a.html` | `archive/2026-12-14/samples/v2/week-02/02a.html` |

`samples/v2/template-demo/` 是原位保留的通用回归夹具，旧 URL 继续直接打开当前夹具；归档副本提供永久固定引用。

## LDS 02A 与 template-demo 隔离验证（未提交产物）

固定报告：[LDS v0.1.0 `docs/audit/r4-mbi-02a.md`](https://github.com/linko-zhao/learning-design-system/blob/v0.1.0/docs/audit/r4-mbi-02a.md)。这是隔离工作区验证，**不是正式迁移、当前课件或 MBI 已提交文件**。

- 输入：MBI [`bc403147fa220c83cad0f17c06513fe6385241708aad60d938216007b9145b43`](https://github.com/linko-zhao/modern-backend-infrastructure/commit/bc403147fa220c83cad0f17c06513fe6385241708aad60d938216007b9145b43) 的 02A 与 template-demo；LDS `abe983010c61431bd46ca8b4c574613b582f23b1c025a6be9ceeaea45e1eff4f` 构建的候选 ZIP（报告明确当时不是正式 Release）。
- 仅隔离生成：`samples/v2/week-02/lds-r4.html`，SHA-256 `8cffa3c206412b6e0d5ca5e671c7e90102fc21b65e96338117c4a5e5b35f37fe`；`samples/v2/template-demo/lds-r4.html`，SHA-256 `3ad1450ff4a235d21bf93bc861764e8b91b3d61bea08d495f656a81f244a5e0f`。两份均不在本快照。
- 产物位置与复跑：按报告「复核与重建」在临时 `$R4/course/` 下生成；[复核脚本包](https://github.com/linko-zhao/learning-design-system/blob/v0.1.0/docs/audit/r4-mbi-replay.tar.gz)只含适配与取证脚本，不含课件。报告记录的跨断点长页深链失败仍是历史验证边界。
- 新 01A 必须使用 #21 指定的正式 LDS v0.1.0 Release，不能把这个候选包或隔离 HTML 当作新轮产物。

## 历史回归

在本目录执行可核对原始发布、builder、模型与证据：

```sh
python3 -B scripts/test-release-index.py
node docs/v2/audit/verify-design-tokens.cjs
node docs/v2/audit/verify-models.cjs
node scripts/test-template.mjs
python3 scripts/validate-lesson.py samples/v2/template-demo/index.html
python3 -B docs/v2/02a/evidence/test-evidence.py
node scripts/test-02a.mjs
sha256sum -c baseline-sha256.txt
```

浏览器依赖和完整 smoke 命令见当时的 [V2.1 验收记录](docs/v2/acceptance-v2.1/README.md)。历史检查通过只证明归档可复跑，不代表新轮已有课件或完成新的 L3 实验。

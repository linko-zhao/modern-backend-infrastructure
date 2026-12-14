# #18 · 02B Markdown 接入验收

> 历史复现记录：以下固定 Toolkit 安装和校验命令只用于回读 #18 验收。当前写作、核对与阅读复核从 [Markdown 内容进度](../../content/STATUS.md) 进入，无需安装 Toolkit。

## 固定身份与交付

- 课程基线：远端 `main` `bc403147fa220c83cad0f17c06513fe6385241708aad60d938216007b9145b43`。Profile 读取真实 `published-lessons` 为 `01A/01B/01C/02A`；按 W02 和 K02 选择下一个未发布、前置 02A 已满足的 B 课。未采用上游 fixture 的课程正文或进度。
- Toolkit `0.1.0-alpha.1` 源 `c9a86f1608c143443364139fd71cdb7d97fd1a83d84b570503ebf29cbefbac9d`，树 SHA-256 `702a1abd65000ff1e8926ebb971f8fc7deb61d9d050793d1e16f14cb37226798`，清单 SHA-256 `3a334a6a0793fcc0cacee28f030786238160bf6a365274e4f6200dd10312c333`，安装锁 SHA-256 `69a84be215df3f0181f0fbf5f225bf3e3717516f8839c000e6afed0236964171`。与 [Toolkit #18](https://github.com/linko-zhao/learning-toolkit/issues/18#issuecomment-7587953455) 对照固定身份；本轮重建的是包目录，不声称重建原 `.tar.gz` 的归档字节。
- [正式 Profile](../../learning.yaml) 和[固定安装锁](../../toolkit/learning-toolkit.lock.json)；[独立内容进度](../../content/STATUS.md)；02B [正文](../../content/02B/content.md)、[元数据](../../content/02B/lesson-source.json)、[来源](../../content/02B/sources.json)。范围是课程源和接入说明，不是发布成品。

## 实际命令与检查

macOS arm64，Node.js `24.13.0`，npm `11.6.2`。在 Toolkit 的临时固定源码检出执行 `npm_config_offline=true node scripts/pack-markdown.mjs 0.1.0-alpha.1 "$TOOL_SHA" "$PACKAGE"`；80 个锁定依赖离线装入，`shasum -a 256 -c` 清单通过，生成的树摘要匹配。`TOOL_SHA` 为上列 Toolkit 源提交，`PACKAGE` 为完整包目录。

| 验证 | 实际结果 |
|---|---|
| `node "$PACKAGE/bin/learning-toolkit.mjs" install --package "$PACKAGE" --project . --format json`；已安装 CLI `verify --project . --format json` | 正式项目首装通过；干净课程副本首装、重装及每次 verify 全部退出 0、零诊断。`cmp toolkit/learning-toolkit.lock.json learning-toolkit.lock.json` 锁字节相同。安装和校验用 `sandbox-exec -p '(version 1) (allow default) (deny network*)'` 拒绝网络。 |
| 安装后 API `loadProjectProfile(process.cwd())`、读取 `Object.values(profile.documents)`、`readProjectProgress(profile)` | 六份权威文件可读，发布 Adapter 零诊断；4 个正式 ID 不含 02B。CLI 无参数退出 2、`CLI_USAGE` 为预期。 |
| `node .learning-toolkit/bin/learning-toolkit.mjs validate --profile . --lesson content/02B/lesson-source.json --format json` | Draft 和绑定报告后的 Reviewed 均退出 0、零诊断。独立副本连续两次结果字节一致；恢复负例后再次通过。 |
| 干净副本临时移走 `docs/v2/02a/evidence/runs/47611386275/r2-slow.json`，重跑 02B 校验 | 退出 1，`RESOURCE_MISSING`（正文及声明资源）、`REVIEW_CANDIDATE_MISMATCH`（复审摘要绑定缺失资源）。恢复后通过。 |
| 干净副本复用课包建临时候选：`02C` 依赖 Reviewed `02B`；`02A` Draft 与已发布 `02A` 同号；`03A` 依赖缺失的 `02C`。分别用 `--lesson` 校验 | 均退出 1，分别 `PREREQUISITE_INCOMPLETE`、`PUBLISHED_CONTENT_NOT_READY`、`PREREQUISITE_MISSING`。没有用 Reviewed 抵消前置，也没有把 Draft 填入正式目录。每个负例清除后，真实候选、内容进度及 index 字节不变。 |
| `python3 -B docs/v2/02a/evidence/test-evidence.py` | 5/5 通过；复算既有探针原件，未执行 Redis。 |
| `python3 -B scripts/test-release-index.py`；受保护文件与固定基线逐路径、逐字节比较 | `INDEX PASS: 4/96 official, 32 weeks, matching h1/path, independent preview/download`。`index.html`、`lessons/`、`labs/`、`.github/workflows/` 共 14 个文件与基线完全相同。 |

## 独立审查与内容批准

第一轮[独立报告](02b-review/review.md)在固定 Envoy 文档入口返回 404 时阻塞，未推进内容进度。将引用改为相同 commit/path 的原始文件后，[上一版复审](https://github.com/linko-zhao/modern-backend-infrastructure/blob/0f55433638534e93191d4b90f6f31934a0a5af2bfcef76bcd07a3f8700ff6c7a/content/02B/review.md)确认 gauge 口径并通过。安装与配置审查发现 alpha.1 必须传 `--lesson`，并指出清单摘要应单点维护；安装说明已修正。

教学复核后增加两组假设诊断，要求学员区分 Go 缓存池等待与连接获取后的缓存 RTT；将 POOL 对照判据前置，并在讲义明确先后只是定位线索。更新后的[独立复审](../../content/02B/review.md)和[绑定文件](../../content/02B/review.json)覆盖该候选。按所有者授权，复核通过后标记 **Content Ready**，不计入正式发布。

历史 Redis 归档仅用于 L2；未运行完整订单链路 L3、上游测试或 HTML/浏览器验证，未验收 `alpha.2` 调度闭环。未迁移历史课、未更改领域模型、未发布或启动日更。

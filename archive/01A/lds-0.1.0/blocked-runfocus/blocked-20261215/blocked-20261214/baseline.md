# MBI 现状调查 · 2026-12-14 UTC

本次仅核对现状，未执行课程生产、构建、浏览器验收或实机实验。未修改仓库。

## 已核实的基线与验收

- GitHub 工具 `fetch_commit(repo_full_name="linko-zhao/modern-backend-infrastructure", commit_sha="main")` 返回 `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403`。MBI 的 HEAD、main、origin/main 均与之相同，工作分支 `codex/course-production-s4-s8`，起始工作树清洁。Git 2.56.1，仓库对象格式 sha256。MAR 本地 HEAD 为 `159ba6fcda64f2e17c89404b90fff258d98acc86`，为 40 位。恢复和发布前须重查权威引用。
- 入口是 `AGENT.md`。production 1.0.0 的 `docs/production/{README.md,prompts.md,records.md,tests.md,check.py,cases.json,record-fixtures.json,run.schema.json,review.schema.json}` 两仓完全相同，只有 `domain.md` 按仓区分。两仓分别执行 `python3 -B docs/production/check.py`，均退出 0，stdout 逐字节相同，SHA-256 为 `ca7ef62604180a5f8baa63390d97ee89524672b0fb029cfb4a42add02c7f8cb3`。覆盖 102 项决策（70 review、12 resume、20 deliver）、运行/报告/结果正反例及格式检查。脚本不启动 Agent，不做生产编排。当前 CLI 只在 README 描述，未实现。新实施需用这组输入直接驱动实现，还需按 tests.md 核实真实授课、整改、独立复审、再次空白会话及受控中断恢复。
- `run.schema.json` 摘要 `f4c3b46975e4035c54ed1ba02e0c75a13e92d8f06cc78d7fdbe4ba0e412e6754`，`review.schema.json` 摘要 `5157d9e6d8d15419e250cea5b338491c3b81245ec94eaec29d95661d4aeb3e12`。均 Draft 2020-12。授权、非审查报告分别取 run 的 `#/$defs/authorization`、`#/$defs/result` 并保留根 $defs。审查报告含 teaching、technical、functional、visual、delivery。禁止在封闭结构随意加键。时间、输入包、隔离凭证、预算增减与前后状态可在 receipt 和 decision.evidence 引用附件中记录。Schema 之外仍须拒绝重复 JSON 键、核对路径和文件原件、身份/版本/轮次、回执、独立双盲、签收状态、同轮合并和实际覆盖。
- `python3 -B scripts/test-release-index.py` 退出 0，正式 0/96、32 周、5 处旧址跳转、234 个归档文件摘要通过。`node scripts/verify-design-tokens.cjs` 退出 0，设计及 LDS 各 25 个 token、159 对约束通过，15 对仅验证限制用法，不能据此判定实际页面。
- 区分旧 Markdown 兼容记录。当前 MBI 本地 Git 无 `docs/acceptance/markdown-compatibility.md` 提及的 `309cdbace755701f63910a7f1a1288d5b75fd65f48ac3bb939da1dac02007a83` 对象和 `samples/markdown-contract/common/`。MAR 共同夹具只有 content.md、flow.svg。旧验收不证明本次实际课件或渲染兼容性。两仓公共 production 用例可直接重跑。

## 01A 与冻结边界

- 由 `content/STATUS.md`、`content/01A/lesson-source.json` 和 `review.md` 确认 W01·01A《超时以后，订单到底成功了吗？》，A 型、K01、无先修、L1。仅旧 Reviewed，未构建，T12 未执行，L2 未取得，L3 未执行。旧增量重审覆盖 `d67493f084e9cc0ae9eba86593bc4e5eb65c0cd7ebcda596b72c35d04874b6ec`。仓内未见可复用生产运行凭证。按 README 的“接续旧候选”及 domain.md，真实生产须在获准副本重过 S1–3，新作者核证冻结 Draft 后再 S4。若从 S4 接入，必须另有可信 S1–3 交接。不得拿旧 Reviewed 推导 Content Ready、实际双审或跳过上游。旧记录原样保留，盲审席不得获取 review.md、状态表、作者自评或历史结论。S8 delivery 另核 review.md 全部链接和记录。
- 课内教学文件共七项，`content/01A/{content.md,lesson-source.json,sources.json,render.json,order.svg,timeline.svg,replay.json}`。绑定 8 个，含讲义、参考答案、两图、L1 工作台及三份源码。回放正常、提交前、提交后、未知、异常五组。声明外部附件为 `labs/week-01/{main.go,schema.sql,run.py}`，工程依据另含同周 `envoy.yaml,compose.yaml,Dockerfile,go.mod`。固定 SYS 还引用 `curriculum-spec.md`。冻结时建议涵盖这 15 个仓内文件，保留完整元数据，排除 review.md 和 STATUS.md。若将这 15 项按当前基线 Git 树原字节、路径 UTF-8 排序，使用 records.md 的紧凑 JSON 计算，得到调查参考摘要 `0ddbbd87c513490fe3ace68af49fde40bcc0538ae9c820a5bdd418caf548a5e4`。这是含历史 reviewed 状态的基线测算，新 S3 须按真实冻结提交和完整清单另算。
- 来源共 18 个。已对 8 个本仓来源用 `git show "$revision:$path"` 核 SHA-256，均与 `sources.json` 对应 `d96b8c8ee7112507303cab9099b15f5e96cf3ff6eb0f629a16c55c2880a44c77` 原件匹配。七个 labs 文件在 HEAD 也匹配。SYS 的 HEAD 全文已变，仅在第 71 行后新增生产与学习边界段落，引用窗口 34–62 未变。保留旧版原件与 HEAD 两套摘要，勿误报来源不符。另 10 个上游来源本次未核读，正式 technical 初审及每次复审要独立逐条核验全部原件、链接、附件和落点。教学席查 T01–05、07、09–11、13，技术席查 T03、05–09、13–14。L1 足以作为 A 型教学模型，禁推断实测。
- 状态更新仅允许顶层 draft → reviewed → content-ready，保留原 sourceCommit 及除该值外字节相同的证据。构建若读取已改元数据和 review.md，均另列页面输入。Builder 接受三种状态、只检查 review.md 非空，须由编排另行强制 Content Ready。页面输入至少包含脚本、实际导入的 Markdown 与领域组件、导航及 render、fragments/workbench JS、校验器、依赖锁、LDS ZIP 和 lock，及任何其他实际读取的非候选文件。受保护路径含 index.html、lessons、archive、.github/workflows，另查 labs、未跟踪和忽略输出。Markdown 仅预览，当前 publish 应阻断。

## 依赖、命令及尚未执行的检查

- 已运行 `node scripts/vendor/verify-vendor.mjs vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.1.0.zip`，退出 0。锁定 LDS v0.1.0 ZIP 摘要 `3e724e782c93faa0575ed8d1bdb22e01ad6c8f836cc9193019b22f1c4977923a`，vendor-lock 摘要 `cf39e6d08bfb314e5a81b6af633939b943a8ff6185f548c4015424e124c89e40`，package-lock 摘要 `245fa3b91c4292762439c573d0978865f46a2da43d3971fd0c44e9a9db850ae7`。
- Node 24.22.3、npm 11.19.1、Python 3.12.14、jsonschema 4.26.0、unzip、cmp、sha256sum 均可用。检查时无本仓 node_modules，markdown-it 15.0.3 与 saxes 6.0.0 需先按锁准备。系统完整 Chromium 156.0.8078.79 在 /usr/bin/chromium，Node 全局可解析 playwright-core 1.62.1，无默认浏览器缓存。domain.md 指定独立测试目录安装 playwright-core 1.56.1 和完整 chromium。脚本支持 MBI_BROWSER_EXECUTABLE 指定现有完整浏览器，记录实际版本及差异。当前 CI 仅安装 headless shell，不覆盖本课 native zoom。
- 以下供授权后的隔离副本使用。本次未执行依赖安装、npm test、构建、浏览器和页面验收。OUT、PW_DIR、SHOTS 由相应席位设为新建仓外目录。入口在 `docs/production/domain.md` 的 S6–8。

```sh
set -eu
BASE=$(git rev-parse HEAD)
npm ci
node scripts/vendor/verify-vendor.mjs vendor/lds/vendor-lock.json vendor/lds/learning-design-system-0.1.0.zip
npm test
node scripts/build-lesson.mjs --source content/01A/content.md --output "${OUT:?}/one.html"
node scripts/build-lesson.mjs --source content/01A/content.md --output "$OUT/two.html"
cmp "$OUT/one.html" "$OUT/two.html"
sha256sum "$OUT/one.html" "$OUT/two.html"
python3 -B scripts/validate-lesson.py "$OUT/one.html"
git diff --check "$BASE"
git diff --exit-code "$BASE" -- index.html lessons archive .github/workflows
git status --short --untracked-files=all
python3 -B scripts/test-release-index.py
```

```sh
set -eu
npm install --prefix "${PW_DIR:?}" --no-audit --no-fund playwright-core@1.56.1
export MBI_PLAYWRIGHT_MODULE="$PW_DIR/node_modules/playwright-core"
export PLAYWRIGHT_BROWSERS_PATH="$PW_DIR/browsers"
"$PW_DIR/node_modules/.bin/playwright-core" install chromium
MBI_SCREENSHOT_DIR="${SHOTS:?}" node scripts/smoke-markdown.mjs "${HTML:?}"
```

S7 真实课不带 --fixture。smoke 断网打开 file://，测 1440、390、320、无 JS 和扩展调用 chrome.tabs.setZoom(2)，须等最后缩放断言和进程退出。脚本不能代替五场景完整操作、断点两侧、真实截图与 D01–10、T12、C08 逐项证据。功能和视觉两席分别使用相同摘要的独立单文件副本。

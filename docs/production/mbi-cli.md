# MBI 历史隔离预览执行补充

新课从 [V3 日常生产](README.md#日常生产)进入。下列旧写操作只供显式回退，调用 course.py 旧写命令时附加 `--legacy`。

先按[主控交接](controller.md)导入 S1–S3，再由同一主控接续。检查依据见[领域规则](domain.md)，报告和摘要遵循[记录契约](records.md)。生产入口是 `scripts/course.py`。`scripts/course_domain.py` 只提供本仓适配与自检，不能批准或发布。

已完成的首课预览、原始回执及跨环境的证据恢复见 [01A 冻结入口](../acceptance/01A/README.md)。

## 前置与冻结

`select` 核对授权课号、工程提交、32 周课序、根目录数据、当前进度及此前课号的交接条件。旧 Reviewed 保留为历史，不能跳过 S1–S3。`preflight` 还须实际核查远端、运行与锁、K 依赖、前课证据、正式目录及保护区。当前入口要求已有 Markdown。没有可信先修交接时停止。

在完整 Git 检出中列出冻结清单。下文沿用主控的 `ID`、`RUN`、`ROOT` 和本席的 `TASK`。

```sh
python3 -B scripts/course_domain.py --lesson "$ID"
```

- 清单包括正文、完整 Source v1、来源、绑定、资源以及来源索引中的本仓原件。按当前版本冻结工程文件，另核固定版本。旧提交整文件与当前版本不同，要保留各自摘要并核对引用窗口。只有原件摘要可用时，还要由研究席、技术席追溯出处。不能用哈希相等代替查证。
- `review.md` 必须存在并有内容，独立于候选。初审不得见此文件、状态表或作者自评。构建读取的 `review.md`、状态版元数据均进入页面输入。交付席逐一核验审查索引的落点。
- 作者与整改者从 Draft 冻结。主控取得对应决策且有写权后，逐步同步 Reviewed 和 Content Ready，每步分别在当前第一父链提交。对每次变化留存原件、前后摘要与差异，保留原冻结提交。以下命令只将新字节输出到标准输出。重定向到不同的新文件，核对差异后在授权副本原子替换并提交。不要重定向到输入本身。恢复时比对实际状态，仅执行尚未完成的转换。

```sh
# 只在相应决策完成时选择一条。回到 Draft 时使用 --state Draft。
python3 -B scripts/course_domain.py --lesson "$ID" --state Reviewed
python3 -B scripts/course_domain.py --lesson "$ID" --state 'Content Ready'
```

状态投影只替换顶层值，保留换行、缩进、键序、嵌套状态和其他所有字节。教学改动必须提交新的冻结版本。未经重新双审不得沿用原批准。若本次目标为 `content`，交付席注明页面与 T12 未执行。

## 逐席核对

按任务包列出的实际 `checkId` 逐项提交检查、定位及原始证据。下表列出适配器下限。修订后两席再次完整检查，并核对待复验问题。

| 角色 | 检查 |
| --- | --- |
| teaching | T01–T05、T07、T09–T11、T13 |
| technical | T03、T05–T09、T13–T14，另交 `links`、`sources`、`resources` 三份逐项核对结果，覆盖全部链接与锚点、固定来源及附件 |
| build | C01–C06，含锁、合成回归、实际课与两份输出的字节比对 |
| functional | C07–C08、T01–T14、D03–D04、D06–D10、`smoke` |
| visual | C07–C08、T12、D01–D08、D10 |
| delivery | `review-index`、`protection`、T01–T11、T13–T14。预览另核 T12、C01–C08、D01–D10 |

页面两席分别实测 `offline`、`width-320`、`width-390`、`wide`、`breakpoints`、`zoom-200`、`keyboard`、`reduced-motion`、`no-js`。各席记录原始日志、看图结果和实际操作，保留独立文件及摘要。未取得 L2、未执行 L3 单列。不能从 L1 推断真实运行结果。

## 构建与回归

S6 构建者使用本次运行已锁定的同一隔离检出，确认主控已同步并提交 Content Ready。按依赖锁准备 Node.js 22+ 与 npm，留存安装输出和退出码，再执行离线双构建。

```sh
set -eu
node --version
npm --version
python3 --version
npm ci
python3 -B scripts/course.py build --controller "$CTL" --root "$ROOT" --run "$RUN" --task "$TASK" --execute
```

`--execute` 记录依赖树、LDS ZIP 与锁校验、回归、两次 Markdown 预览构建、`cmp`、SHA-256 和 HTML 校验。V2 模板回归会临时改写 `lessons/week-02/02b.html`，所以 S6 的 `npm test` 只能在一次性隔离副本中运行。构建命令已通过 `python3 -B scripts/course_domain.py --regress` 自动复制回归输入和已安装的依赖。单独复跑也用该命令，禁止在生产检出直接运行 `npm test`。

若 `MBI_PLAYWRIGHT_MODULE` 非空，`scripts/test-markdown.mjs` 还会用 Chromium 在合成夹具上执行 C07 回归。此时须在启动构建前准备好下文的浏览器环境。变量为空或未设置时跳过该项。两种情况下均须在 S7 对实际课件独立执行完整双审。构建者核对原始输出，按任务包交报告，失败时保留日志，不得手改 HTML。

`page-fix` 仅可修改任务包 `writeRoots` 列出的 Markdown Builder 和呈现源码。主控将 [适配器](../../scripts/course_domain.py) 的 `page_fix_inputs` 与授权范围取交集，排除候选与保护路径。审查索引、状态元数据、生产控制代码、校验器、测试与夹具、依赖与锁、LDS 归档和 V2 专用模板均只读。共享文件仅可调整本课 Markdown 预览所需逻辑。需要增改回归测试时，另行授权并派发工程任务。整改后由新构建席重走 S6，再由两位新审查者复验。

## 页面实测与交付

S7 按 [domain.md](domain.md#s7-页面验收) 为两席分别准备完整 Chromium、Playwright 和断网的单文件副本。功能席使用以下命令。视觉席独立测量和看图。

```sh
set -eu
export MBI_PLAYWRIGHT_MODULE="$PW_DIR/node_modules/playwright-core"
export PLAYWRIGHT_BROWSERS_PATH="$PW_DIR/browsers"
export MBI_BROWSER_EXECUTABLE="$(node -p 'require(process.env.MBI_PLAYWRIGHT_MODULE).chromium.executablePath()')"
test -x "$MBI_BROWSER_EXECUTABLE"
sha256sum "$HTML"
MBI_SCREENSHOT_DIR="$SHOTS" node scripts/smoke-markdown.mjs "$HTML"
node scripts/test-markdown-geometry.mjs "$HTML"
sha256sum "$HTML"
```

真实课禁止传 `--fixture`。须核对 smoke 的 Chromium 原生 200% 缩放结果、逐帧坐标、两类几何负例的拦截记录、两个脚本的退出码及 HTML 前后摘要。两席各自附 `evidence/browser.json`、实际截图与操作日志。S8 交付席从主线、受保护路径、候选、页面和封存证据重新核对，执行[保护检查](domain.md#保护检查)。当前只交隔离预览，正式目录、归档、调度、学习状态不变。

在主控收取 S6 成功报告之前准备上述浏览器环境。主控、功能席与视觉席使用相同的显式路径。若使用已安装的 Chrome for Testing，直接把浏览器变量设为该可执行文件的绝对路径。后续状态核查、恢复和交付须保留相同环境，包括 `PLAYWRIGHT_BROWSERS_PATH` 是否设置。

使用上述浏览器环境执行 `node tests/test_mbi_history.mjs --html "$TASK/page/preview.html"`。在三档宽度复查跨折叠的刷新、后退、前进和目录定位，并用普通历史往返后主动滚动的路径检查阅读位置恢复。它是本课形态下的补充回归，完整功能与视觉复验仍按 S7 执行。

## 适配器回归

按主控交接说明准备 Python 和 jsonschema，执行 `python3 -B tests/test_course_domain.py -v`。测试核对实际构建清单，并在临时 Git 仓库验证页面整改派工范围和越界拒收。测试不构建真实课件，也不生成生产报告。

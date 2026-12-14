# #21 · Markdown → LDS 验收记录

## 结论与范围

本仓长期规范见 [Markdown → LDS 转换契约](../markdown-render-contract.md)。已交付本地 Builder、固定 LDS、订单 Adapter 和合成夹具。`content/01A/` 在本地及远端 `main` 均未出现；未用归档 01A 或合成课件替代 [#22](https://github.com/linko-zhao/modern-backend-infrastructure/issues/22) 的内容候选。**#21 不满足关闭条件。**

公共基线取 [#21](https://github.com/linko-zhao/modern-backend-infrastructure/issues/21) 和 [MAR #37](https://github.com/linko-zhao/mini-agent-runtime/issues/37) 的 v1.0 候选语义、五类绑定及 C01–C08。本仓夹具可供对照，但未取得对方采用同一夹具或通过回归的确认。比对 MAR 当前 [`markdown_anchors`](https://github.com/linko-zhao/mini-agent-runtime/blob/2c6673cbf8398e307b91a3638d224f50d599c0a4/scripts/check-course-structure.py)：旧检查器按行扫描 ATX 标题并移除字面 `_`；本仓按 CommonMark 显示文本解析 ATX/Setext，保留 `_`（夹具 `状态_与边界`），最终 ID 冲突阻断。差异以候选正文要求和实际渲染为依据；对方检查器及共有用例仍待同步确认。两仓不以规范全文或 HTML 的字节相同作为兼容条件。

## 固定输入与产物

- 开工基线：`9e5692c6cf67695a71115ffe88a7e7481df6e1641d814300cd330ef44264bbe5`。
- 构建输入：[合成夹具和声明附件](../../samples/markdown-contract/content.md)。仅回归用，元数据为 Draft；运行快照是 L1 合成数据。源码摘自固定订单实验 Git blob；源码核查不等于 L2/L3 实测。
- [LDS v0.1.0 Release](https://github.com/linko-zhao/learning-design-system/releases/tag/v0.1.0)，Tag 提交 `102acb850a6587cd0ddd0166c0fe51d21e8f016ae6e890ede5deb5f370a787a3`。下载正式 ZIP、SHA-256 清单和样例锁，与 Release 摘要核对；使用包内官方 verifier。升级或回滚时 ZIP 与锁一起切换，不重新生成历史 HTML。
- 工具：Node.js 26.8.1、npm 11.19.0、Python 3.14.4、markdown-it 15.0.3、saxes 6.0.0、Playwright Core 1.66.0／Chromium 160.0.8195.19。

| 路径（夹具目录 `samples/markdown-contract/`） | SHA-256 |
| --- | --- |
| `content.md` | `a6e8957943e5a8eacb12e51798f6520daba9cdd2205abfb674a584de4f43560e` |
| `lesson-source.json` | `a99df7e1d7d69742daee19f8b8fdec8daa3fb23351414dc90cd3b4b34b2188d9` |
| `sources.json` | `084d19c076cd07c2a2620d86ba5768d0c448cbf34ef8ff5f409fc8e9964a67a4` |
| `render.json` | `b9c8d9733914c9fef9496121ce1c126990c0869b8a104769674aa7c98ce084ef` |
| `review.md` | `3fdb2045b80236daaf689ff1c3a4dda0d744502b7bfe0b2e6d6a065d979c5c16` |
| `assets/flow.svg` | `d85bfd178cf936f53603e0f1d0b8a51a0867a5b072274d2f86c1fc34bc602b37` |
| `assets/scenario.json` | `d0846ee82e5518a8dbf984ffef641ccf6d0d2f88c33958f2eff77d1ad41ea183` |
| `assets/source.sql` | `1eea35af94f9a0986abf4088e17c1f3ff8a9e571fb94e7ea63f2b27db47dea6b` |
| `vendor/lds/vendor-lock.json`（仓库相对） | `cf39e6d08bfb314e5a81b6af633939b943a8ff6185f548c4015424e124c89e40` |
| `vendor/lds/learning-design-system-0.1.0.zip`（仓库相对） | `3e724e782c93faa0575ed8d1bdb22e01ad6c8f836cc9193019b22f1c4977923a` |
| `previews/markdown-contract.html`（本地、未提交） | `1b5f929d72d5c836470b5549d0c1f33c06042288abfa15990feeb5cb75860c02` |

## 实际验证

| 门禁/命令 | 结果 |
| --- | --- |
| `npm test` | 通过：旧模板确定性、Markdown 33 项（含 C01–C06、课程结构负向检查）、固定 LDS 25 色和发布索引 0/96；核对 234 个归档文件 |
| `node scripts/build-lesson.mjs --source samples/markdown-contract/content.md --output previews/markdown-contract.html`；`python3 -B scripts/validate-lesson.py previews/markdown-contract.html` | 通过：16 个 ID，一个 Workbench。另用 `unshare -Urn` 在无网络命名空间构建；与同源预览 `cmp` 字节一致 |
| `node scripts/smoke-markdown.mjs previews/markdown-contract.html --fixture` | 合成 C07 通过：Chromium `file://` 断网、1440/390/320px、中心轴、Unicode 父子深链、讲义与答案折叠、键盘、宽图局部滚动、预测、步进、播放、场景切换/复位、减少动效和无 JS。真实 200% 页面缩放为 640→320 CSS px；截图保存在本地 `previews/markdown-contract-evidence/` |
| `node scripts/smoke-lesson.mjs samples/v2/template-demo/index.html --demo`；`node scripts/smoke-v2-release.mjs`；归档 02A `node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a` | 通过：旧路径真实 Chromium 回归、归档入口和同源下载。02A 的 9 个场景、对照、记录、导出和 L2 保持均通过 |
| 归档 `node docs/v2/audit/verify-models.cjs`、`node scripts/test-02a.mjs`、`python3 -B docs/v2/02a/evidence/test-evidence.py` | 通过：历史订单模型，02A 144 个配置、2,216 个快照、77 条源码固定链接，5 项证据检查。不是本轮中间件实测 |
| `git diff --exit-code <开工基线> -- index.html lessons archive .github/workflows` | 通过：不改正式索引、历史 HTML 或工作流，不发布、不恢复自动化 |

## 双轴审查

- **Standards**：已修复讲义键盘焦点、源码证据 ID/状态、与预测分离的逐步诊断、表格可访问名称、嵌套折叠的浏览器选择器；统一 Workbench 检查字段。
- **Spec**：已补课程目录下的 H2/教学职责、独立讲义、答案和订单图闸门，收紧 MBI 元数据及来源读取日期，绑定错误包含 `render.json`、条目/目标与原因；嵌套折叠修复同上。

## 未验证

待 #22 经独立阅读与专业复核的正文、声明附件、绑定和 `review.md` 到位后，用同一 CLI 构建授权的 01A 预览，实际执行该候选的 C01–C08、T01–T14 和适用 D 系列。尚未完成真实 01A、MAR 共测、当轮 L3 工程运行、实体读屏或跨浏览器验证；保留各自的审核与发布边界。

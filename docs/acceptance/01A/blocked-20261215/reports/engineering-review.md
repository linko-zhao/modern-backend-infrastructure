# I15、I16 独立工程审查

2026-12-15 UTC，审查范围为 Markdown 片段导航及补充回归。**本轮工程审查通过。** 对以下确切字节未发现仍能复现的 I15、I16 或原门禁削弱。结论只覆盖所列版本与路径，正式构建及两席 S7 全量验收另行执行。

## 对象与依据

仓库基线 3ef2c3f074bde6beaa1ab1cbba3af8bc84d5b818c9a68c58c91a17127feddb0c。查阅 AGENT.md、design.md 的 §8.2、D04、D08、生产契约与 docs/acceptance/01A/audit/mbi-focus-adjudication.md。未修改仓库、开发副本或既有报告。下列文件相对 /workspace/work/plus/code-review，原始记录和截图可用 sha256sum -c checksums.txt 核实。

| 对象 | SHA-256 |
|---|---|
| 基线 templates/lesson/scripts/markdown-fragments.js | 58992155072f60cd9581d2bf65bf1ca93bfcd43f26ebc9cc0cc082caf864226e |
| 基线 tests/test_mbi_history.mjs | 7aa06dd4bc660f6f6459307d66d30bce459b2ba5a52966588f4889b4e14cc521 |
| 原页 base/page/preview.html | 3925af2add521feb488b613a601317a4db9f6ffab697203727504609b865ebec |
| v5/markdown-fragments.js | 9f250f02a409bf229d5e92b5ad7b4aec3861d93e29bdc192f3b421bb2fde9fe7 |
| v5/test_mbi_history.mjs | a52f3358c7db6ebb482f9662f6dedfa543198b205b9ce2173aed4a22356ca9b0 |
| v5/page/preview.html | 6efa08e9bb03e4ae2f906d2da39b7dbf026c2d0db5e999393546783255550bdf |

最终独立执行时重取 fix-dev/repo 的源码、fix-dev/v5/page 单文件与 plain-test 的脚本，确认源码文本逐字嵌入该页面，测后复算以上三份摘要相同。开发中另发现 v1 的部分轮廓遮挡和 v2/v3 的三级标题返回误下载，已及时告知主控及开发并对上述最终字节复验。

## 实现核查

- L37–63 按实际顶栏底边、轮廓宽度和偏移计算。正文普通键盘焦点通过 focusin 校正，保留原生 Tab、Shift+Tab、Space 和 Enter，排除 tabindex 为负的恢复目标。没有新增全局按键拦截、主动点击、外部依赖或网络访问。
- L65–90 在下一帧只处理仍未更换、已不可完整看见的旧焦点。优先选择当前可见标题，再选择当前可见的阅读块，排除隐藏折叠内容，讲义选择容器，图可从中段继续。preventScroll 及负 tabindex 不新增普通 Tab 停靠点。无可用落点时清除旧焦点。
- L94–123 将原有折叠高度变化校准和续读焦点分开。手动位置偏离、没有片段或非目录深链均能清理旧章节的屏外控件。未按题目、中文标题、具体像素滚动量或文件名编写修复。
- 脚本与基线差异仅抽取原折叠定位逻辑、对 900 高视口将鼠标 y=450 等价写成高度一半、增加场景及注册。原来的检查、离线新页面、超时、失败退出逻辑均保留。原三档各三项共 9 项，加 1440 宽 4 项及 320/390 宽各 2 项，实跑 17 项全过。新增用例区分 Tab、Space、Enter，核对阅读位置、目录、激活状态及浏览器下载事件，含无锚点首记录。普通反向 Tab 同时检查可见讲义能开关、可见来源链接能下载。图定位断言允许大型图只露一部分，另有独立 H3 路径检查图的轮廓及中心命中。

## 离线实测与复跑

Node v24.22.3、Chromium 151.0.7922.34、Playwright，普通缩放，独立 file:// 单文件、offline:true。附加探针只读取 DOM，输入为实际键鼠、导航及历史操作。脚本、原始日志与退出码均保留。复验时另设输出目录，避免覆盖证据。

```sh
source /workspace/work/plus/env.sh
cd /workspace/work/plus/code-review/v5
node --check markdown-fragments.js && node --check test_mbi_history.mjs
node test_mbi_history.mjs --html page/preview.html
node ../focus-boundary.cjs page/preview.html "$(mktemp -d)"
node ../focus-immediate.cjs
node ../examine2.cjs
```

页面复验席可直接从自有目录运行 `node /workspace/work/plus/code-review/focus-boundary.cjs "$HTML" "$SHOTS"`，环境变量同上，第二个参数为自有截图目录。原始对照是从 base 目录各执行一次 focus-boundary.cjs 与 examine2.cjs。

| 证据 | 结果 |
|---|---|
| v5/syntax.exit、history.log、history.exit | 语法及 17 项退出均为 0 |
| base/boundary.log、boundary.exit | 7 项中 H3 及两档宽度的 −77、−80 共 5 项失败，可见对照 −84 两项通过，退出 1 |
| v5/boundary.log、boundary.exit、images/ | 同一探针 7 项全过，退出 0，无外部请求或页面错误。观测值包括活动元素、轮廓、顶栏、中心命中、实际下载和讲义状态 |
| v5/immediate.log、immediate.exit | 目录点源码立即 Tab，500 毫秒后来源索引仍有焦点。反向 Tab 至讲义的上边为 99.47、70.28、5.80，顶栏底边为 65、65、0，轮廓 5。依次为 1440×900、390×900、320×500，退出 0 |
| base 和 v5 的 continuation.log、continuation.exit | 手动比对诊断日志，脚本退出 0 仅表示采样完成。原页工作台、H3、时间线均有误下载事件，v5 无。工作台滚动 800 后返回 y=4973，下一 Tab 就地到表格 |

**H3 路径。** 1440×900 打开首章、三级标题「为什么取消不能替事务做决定」，后退再前进，滚轮下移 410，点源码目录，Tab 至来源索引，后退、Enter、Tab。原版仍从屏外下载 sources.json。修订版恢复至 y=2363 的可见段落，Enter 未下载，Tab 到本节时间线图，图轮廓可见。

**顶栏临界值。** 320 和 390×900，先打开参考答案再打开源码，滚轮分别向上 77、80、84，后退、Tab 至讲义、前进、Space。前两组讲义上沿约 64.6、67.6，顶栏底边 65、轮廓 5，分别压住控件或轮廓。修订版焦点回源码标题，Space 正常滚页且讲义保持关闭。最后一组讲义上沿约 71.6，轮廓仍完整，保留原焦点且 Space 能展开。实际查看 v5/images/390-80-restored.png 与 320-84-restored.png，分别看到源码标题和讲义的清晰轮廓。

## 已知边界

首载直接以 #两条时间线 或上述 H3 为地址，跳过首次历史往返，手滚 410、切至源码、Tab、后退，在此浏览器原页及修订版均回到片段位置 2792/1953，未保留 3202/2363。此路径没有误激活，下一 Tab 到时间线图。证据见两份 continuation.log 的 direct 和 childdirect。与已建立历史记录后能恢复手动位置的路径须区分。没有验证其他浏览器，也未在本工程任务重跑完整 S7 或对上线作裁定。

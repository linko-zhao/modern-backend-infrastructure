# 01A RUN 焦点专项工程审查

**结论：通过本次修订及定稿回归的专项核查。** 原末项 RUN 焦点底线被裁，按 D04、D07、D08 重要键盘路径问题判 P1，已在独立重建页复验关闭。本次变更范围未发现未解决的 P0、P1 或 P2。下文单列未改动的无 JS 矮屏图形阅读边界。此次为独立工程检查，不签署课程生产阶段、全页合格或发布决定。

## 输入与变更

- 在 /workspace/modern-backend-infrastructure 读取 AGENT.md、design.md 和 docs/production/{domain,mbi-cli,README}.md。基线 caf94b029c3983b6bc490b9cef4df1128909787c6c5e552a1135c3c62c110a44。只读生产检出，导入 /workspace/work/focusend/env.sh，使用已有依赖。以下证据相对本文件旁的 code-review/。
- 基线 templates/lesson/components/build-markdown.mjs SHA-256 为 4419942e7cdd7148a3730ee13f8ea716625bf468444bcbaf92488ca20b29c6b1，新版 6011a934d4bd4aae5a9d0534fbcc0f7f8e4f96470c50be862b8d57555f3d5ee0。指定文件 git diff --check 无输出。
- 旧页 docs/acceptance/01A/01A.html 单文件副本 old/01A.html，b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2。独立执行 node scripts/build-lesson.mjs --source content/01A/content.md --output /workspace/work/focusend/code-review/new/01A.html，退出 0，148709 字节，9680ae8a047e85a6c473fd384ab039cc154302320a481edafde29ca8f78edf24。见 build.log 的源码与产物完整差异。
- 模板第 76–79 行增加 scripting: enabled 媒体规则。该规则适用所有用此模板生成的启用脚本的 Markdown 页。在末尾主栏留出 3+2+1=6 CSS px。末折叠项另有 1px 边框，焦点环需向外 5px。无预留时，浏览器滚到文末已不能再为描边让出空间。增加预留后，滚到页底有约 2px 余量。既有 focusin 会在再次聚焦时向上取整补足所需滚动，剩余距离仍能落入目录末章的 2px 判定区。无 JS 仍为 8px。两页除上述规则外字节相同，未换掉组织结构、目录或历史脚本、教学内容、固定 LDS 和焦点样式。

## 实测与判据

Node v24.22.3，playwright-core 1.56.1，完整 Chromium 151.0.7922.34，路径 /workspace/work/mar-domain/browsers/chromium-1234/chrome-linux64/chrome。直接 file:// 打开孤立 HTML。有效样本逐步复核 navigator.onLine=false、脚本媒体状态、横向溢出、hash 和目录。未见运行错误或非预期请求。脚本不注入课件，不调用页面的 focus 或 scrollIntoView 来推进 RUN 测试。

- 定稿 /workspace/work/focusend/regression/test_run_focus.mjs，c9d86470c37eb89d34a23dc38cee787172ae8e73b84886a114d291f01e74cc72。分别 node <脚本> --html <单文件副本>。old-test_run_focus.log 退出 1，6/12 失败，全部为 JS 的 RUN 焦点失败。new-test_run_focus.log 退出 0，12/12 通过。两次均 unchanged=true。old-initial.log 为定稿前试跑，排除。
- node tests/test_mbi_history.mjs --html <单文件副本>。old-test_mbi_history.log 和 new-test_mbi_history.log 各 17/17，退出均为 0。三档宽度检查目录、跨折叠刷新与前后退、人工滚动历史恢复，窄屏前进及逆序焦点、宽屏未锚定入口及恢复后 Tab、Enter、Space 均通过。
- 独立脚本 examine.cjs 和 zoom16.cjs 各执行 node <脚本> old 与 node <脚本> new。浏览器脚本退出 0 表示采集完成，结果按逐步 JSON 和错误列表评判。100% 视口为 320×900、390×900、1440×900、320×300、390×420、1440×360、1199×641、1200×640、1200×641、1440×1200，后七项启用减少动效。另用 chrome.tabs.setZoom 原生 200%，640×757 → 320×378，DPR 1 → 2，无 JS 组在导航前用 CDP 禁用脚本。每项分启用和禁用脚本，分别从 #源码与证据 和页首开始，共每版 44 路。
- 直达后连续 Tab 四次，核查来源索引、API、DDL、RUN。页首以真实 Tab 顺序遍历至同一链路，随后 End 到底、向上 8 CSS px、Shift+Tab 回 DDL、Tab 再聚焦 RUN。手动滚动瞬间可把焦点移出视口，重新聚焦时必须完整。独立操作 Space 展开、Tab 到 run.py 链接和代码、→ 在代码内滚动、逆序两次、Enter 关闭，补充定稿回归的 Enter 展开和 Space 关闭。记录 activeElement、焦点命中、可见轮廓及边距、开合、滚动量。普通主区控件含 2px 实线和 3px 间隔检查四边与顶栏。跨视口代码区核查实见片段、两侧和局部滚动。
- 原始记录为 old.jsonl、new.jsonl 中的尺寸编号项和 old-z3.jsonl、new-z3.jsonl。编号末两位依次表示启用 JS 与从页首起步，1 为是。每版有效 968 个采样点。旧页 JS 22/22 路均重现底线被裁，旧无 JS 22/22 路正常。新页 RUN 链路 44/44 通过。新页 JS 再聚焦底部净距最小 0.125px，最大 0.828125px。API、DDL、源链接、代码滚动及返回未见退化。见 summary.py、summary.log 和逐步 edges（左、右、上、下）记录。
- 初次缩放试跑的 -zoom- 项在分离截图 CDP 会话后出现在线标志变化，部分入口再次导航重置缩放，全部排除。zoom.cjs 的 -z2- 项确认保持断网和 200%，但滚轮 8 设备像素只移动 4 CSS px。最终使用 zoom16.cjs 的 -z3- 项，实测移动 8 CSS px。原日志均保留。

| 直达第 4 次 Tab，净距 CSS px | 原 JS | 新 JS | 无 JS 两版 |
|---|---:|---:|---:|
| 320×900 | -4.2031 | 1.7969 | 3.9375 |
| 390×900 | -3.5156 | 2.4844 | 3.6406 |
| 1440×900 | -4.1719 | 1.8281 | 3.6094 |
| 原生 200% | -4.4453 | 1.5547 | 3.7266 |

复看 old-320x900-1-0-RUN.png、new-320x900-1-0-RUN.png、new-1440x900-1-1-refocus.png。旧图仅见竖线延伸到屏幕外，新图可见完整底线。pix.py 在截图末 14 行统计 #495967 像素，详见 pixels.log。有效样本每版每种 JS 状态各 33 图（直达聚焦、关闭、页首再聚焦）。旧 JS 底线均缺失，新 JS 和两版无 JS 均有完整横线，100% 双行，200% 四行，见 new-z3-1-0-RUN.png 等。

**目录。** 每版 JS 528 个采样点均有唯一正确 aria-current=location，无 JS 保留原生折叠，无动态高亮。核对锚点锁定、文末与普通阅读判定线。1440×900 页首遍历至 RUN 时为「源码与证据」，上滚 8px 后及回到 DDL 为「理解验收」，Tab 返回 RUN 后余 1px，恢复「源码与证据」。此时展开后文档增高，源码标题仍在 y=187.47，尚未到 81px 判定线，已离开文末，普通滚动跟踪显示「理解验收」符合当前实现。进入代码后恢复「源码与证据」。直达锁定锚点时另按目标章判断。没有把键盘聚焦等同于章节高亮。

## 边界和分级

- **既有局部阅读限制，P3 改善建议。** 320×300 无 JS 从页首第六次 Tab 进入系统图，图为 288×258 横滚区，含环 268px 可放下，原生滚动另计 80px 起始与 8px 结束边距。图顶 56.70，底 314.70，底线超出 19.70px。上下文提示、文字、顶部及左右焦点线均可见，顶栏已滚离，无控件遮挡或内容丢失。→ 图内滚动 40px，↓ 页面滚动 40px 后环完整且焦点不变，Tab 继续正常。新旧一致，320×360 无此现象。按 D03、D08 宽图局部滚动例外保留观察，未将初聚焦判作四边全见。建议后续独立评估无 JS 矮屏取消粘性时是否相应减小滚动起始边距。本次不改无 JS 样式。见 edges.log、new-320x300-0-edge-start.png 和对应 ArrowDown 图。
- **其他探针告警已核消。** 390×900 和 390×420 的正文讲义链接跨行，外接矩形中心落到行间空白。两版各行片段中心均命中、四边均在可视区，见 segments.log。1440×360 第十个 Tab 的目录「理解验收」内描边几何底 360.375，实际两行各 640 像素完整，Enter 成功聚焦章节，见 edges.log、pixels.log 与对应 edge-start 图。
- **回归质量。** 定稿能以不同退出码区分缺陷与修复，检查实际焦点顺序、文件身份、稳定几何、上下界、命中和目录末项切换。使用 01A 的章节名、来源名与固定高度，适合作为该页定向回归。其仅记录中间 Tab 路径，未逐个断言这些控件，目录目标断言主要限 1440 收起态，无法单凭几何和中心命中发现透明描边或所有局部覆盖；矮屏、缩放及像素检查由本席另补。P3 可把矮屏样本纳入后续长期测试。未验证跨浏览器、实际设备、屏幕阅读器、任意缩放与未来其他 Markdown 页。未执行完整 S6/S7、生产编排、实验及发布。
- 证据索引 code-review/hashes.sha256，SHA-256 为 726b5baa37dfba2e5edb1dc2e09228a25518af4f32a6a6775e258eaa67abccb0。未改仓库、其他运行或依赖，未留临时源码树及浏览器缓存。

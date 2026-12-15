# 01A · 超时以后，订单到底成功了吗？

**S7 Blocked，未达到 Verified。** [独立 HTML](01A.html) 供断网复现。正式进度仍为 0/96，未启用调度。

[运行记录](run.json) · [独立交付核查](reports/final-audit.md) · [双仓对照](dual.md) · [文件校验](SHA256SUMS) · [主控手册](../../production/controller.md)

本轮关闭了 I17。启用脚本时，页尾最后一个 RUN 的 44px 开关仍可见、可操作，但焦点框的下边线超出视口。D04 要求焦点不被裁剪，本轮未通过对应的 T12。详见[独立裁定](reports/outline.md)。本轮授权限无脚本焦点，未将脚本模式的实验改动带入候选，未进入 S8。

## 从键盘复现到复验

禁用 JavaScript 后，从页首用两次 Tab 和 Enter 进入讲义，再按 Shift+Tab。上版的焦点会落在被顶栏遮挡的讲义开关，按空格会在看不到开关时折叠正文。小屏从“源码与证据”深链进入也能复现。该问题编号 I17，对应上轮运行的内部编号 I3。

模板只在禁用脚本时调整控件的滚动边距，给讲义开关、标题间隔和页尾焦点框留出空间。原生切换后焦点仍在开关上。整改席在三档宽度下测得讲义焦点框与顶栏的间距为 9.66–10.13 CSS 像素。额外刷新测试在并发下等待 100 毫秒时有 5 组未观察到展开状态。原日志保留，延长等待至 800 毫秒后，同样 12 组检查均通过。

| 路径 | 检查内容 | 结果 |
|---|---|---|
| 无脚本，320、390、1440 像素 | 页首跳转、反向 Tab、空格或 Enter 两次切换、继续 Tab 至来源下载 | 6 项通过 |
| 无脚本，320、390 像素 | 直接打开源码深链，从下载链接反向 Tab，开合后继续阅读 | 2 项通过 |
| 启用脚本 | I15、I16 历史导航、返回后键盘操作、焦点边界与深链 | 17 项回归与 7 项补充检查通过 |

[CSS 所在模板](../../../templates/lesson/components/build-markdown.mjs) · [无脚本回归](../../../tests/test_noscript_focus.mjs) · [上版 8 项失败日志](reports/original-noscript.jsonl) · [脚本回归](../../../tests/test_mbi_history.mjs) · [独立工程复验](reports/engineering-review.md)

两席独立核对真实单文件的断网阅读、窄屏、桌面、原生 200% 缩放、键盘焦点、减动、无脚本、目录、折叠、图表与订单回放。五组回放是 L1 教学推演。未取得 L2，未执行 L3。

## 仍未通过的检查

启用 JavaScript，直接定位到“源码与证据”，连续按四次 Tab 到 RUN。按 Enter 展开，继续 Tab 至下载链接和长代码，反向返回并用空格合上。控件文字与开合箭头可辨，键盘可操作。受影响的是焦点轮廓的下边线，未发现 I17 的盲操作重现。

| 宽度 | 交付页 | 隔离试修 8px | 隔离试修 6px |
|---|---:|---:|---:|
| 320 | −4.203 | +3.797 | +1.797 |
| 390 | −3.516 | +4.484 | +2.484 |
| 1440 | −4.172 | +3.828 | +1.828 |

数值为 900 像素高的视口底部与焦点外框间的净余量，单位为 CSS 像素。负数表示裁切。上轮 V01 为 P3 建议。本轮功能 I18、视觉 V18 分别对应本次账本 I2、I3，保留两条原始记录，按同一根因合并试修。独立裁定为 P2。阻断依据是适用的 D04 焦点不裁剪检查失败。主控据此保留失败的检查和各席意见。

两份副本仅改变启用脚本时的末尾留白，均通过历史、边界、无脚本专项和原生 200% 缩放 smoke。1440 宽时，从页首 Tab 到 RUN、上滚 8 像素再反向和正向 Tab，8px 方案的目录仍指上一章，6px 方案恢复末章。所有版本展开 RUN 时目录均有短暂回到上一章的现象，Tab 至代码后恢复。后续建议优先评估 6px 方案，重建并复测目录、短视口、字号缩放及完整双审。两份试修均未写回交付页。见[试修记录](reports/isolated-trial.json)与证据包中 `tasks/page-fix-ccaf979dc7d4/evidence/` 下的差异、构建、测试命令与截图。

## 本轮独立报告

两轮页面双审分别执行 33 项功能检查和 21 项视觉检查。第一轮检查 I17，第二轮在隔离试修后复核交付页，四份单文件副本与 S6 输出逐字节一致。各席对同一裁切影响的汇总范围略有不同。下表保留每份报告中未通过的项目，不能把自动 smoke 成功折算为整项通过。

| 审查任务 | 未通过的检查 |
|---|---|
| functional-3738f4f7d0ff | C07、C08、T12、D04、D10、keyboard |
| visual-703c6cfa9ef5 | C07、T12、D04、keyboard |
| functional-b55a1afeb37f | C08、T12、D04、D08、D10、width-320、width-390、wide、keyboard |
| visual-9065433b5f08 | C07、T12、D04、D08、D10、keyboard |

`page-fix-ccaf979dc7d4` 的 pass 表示隔离实验和风险记录完成。复验仍按交付文件判断。受阻后，本次主控分别执行 status、report、resume，未新增派工，运行记录摘要保持不变。

[preflight · 6 项 · pass](reports/preflight.json) · [page-fix-f518c5758a29 · 1 项 · pass](reports/page-fix-f518c5758a29.json) · [build-9320ffa66234 · 6 项 · pass](reports/build-9320ffa66234.json) · [functional-3738f4f7d0ff · 33 项 · fail](reports/functional-3738f4f7d0ff.json) · [visual-703c6cfa9ef5 · 21 项 · fail](reports/visual-703c6cfa9ef5.json) · [page-fix-ccaf979dc7d4 · 1 项 · pass](reports/page-fix-ccaf979dc7d4.json) · [functional-b55a1afeb37f · 33 项 · fail](reports/functional-b55a1afeb37f.json) · [visual-9065433b5f08 · 21 项 · fail](reports/visual-9065433b5f08.json)

| 席位 | 问题 | 级别与判断 | 依据 |
|---|---|---|---|
| functional-3738f4f7d0ff | I17 | P1 · fixed | header 经 Tab×2、Enter、Shift+Tab，三宽轮廓上缘高于顶栏底的净空分别为 9.66、10.13、9.69px。直达源码经 Tab 与 Shift+Tab 净空分别为 9.66、10.13、21.69px。中心命中、四边完整，收展后可继续至索引。原 17+7 项亦通过。 |
| functional-3738f4f7d0ff | I18 | P2 · open | 闭合时剩余滚动距离为零，5px 轮廓外扩在三宽分别超出 4.203、3.516、4.172px，focusin 滚动无法创造余量。禁脚本 8px 留白可容纳。正文、中心、另三边仍可见，收展及后续 Tab 均成功，按局部体验问题评 P2。实测仍违反 D04 不裁剪，尚无修复处置，不能通过。 |
| visual-703c6cfa9ef5 | I17 | P1 · fixed | L540–550 给无脚本摘要和讲义锚点留出空间。三宽页首逆向聚焦环上缘为 74.66、75.13、74.69px，高于顶栏底线的数值 65px。直接源码逆向也命中讲义，1440 另测环上缘 86.69px。收展保持可见，可继续到下载链接。17+7 项历史和临界回归通过。 |
| visual-703c6cfa9ef5 | V18 | P2 · open | L542 仅禁脚本时留底，JS 模式文末无法继续下滚。禁脚本余量均超过 3.6px。文字和其余三边可见，收展和前后导航均可用，按局部体验定 P2。D04 明确要求不裁剪，本轮未满足，不作残留放行。 |
| functional-b55a1afeb37f | I2 | P2 · open | 本次只看指定单文件。2px 外框加 3px 偏移，底部净余量依次为 −4.203、−3.516、−4.172px。反向回到摘要时可见，关闭又裁切。页尾剩余滚动量为 0，L542 仅在 scripting:none 下补空白。禁脚本对应余量为正。design.md §9 D04 要求焦点不裁剪，未达到关闭条件。 |
| functional-b55a1afeb37f | I3 | P2 · open | 本次只看指定单文件。2px 外框加 3px 偏移，底部净余量依次为 −4.203、−3.516、−4.172px。反向回到摘要时可见，关闭又裁切。页尾剩余滚动量为 0，L542 仅在 scripting:none 下补空白。禁脚本对应余量为正。design.md §9 D04 要求焦点不裁剪，未达到关闭条件。 |
| visual-9065433b5f08 | I2 | P2 · open | 从页首逐次 Tab 复现，展开仍少底边，逆向返回一度完整，Space 收起又裁切。L542 的 8px 留白限于 scripting:none，启脚本时已达滚动极限。黑灰轮廓底线完全落出画面，违反 D04，不可记为非门禁残留。两编号同因。 |
| visual-9065433b5f08 | I3 | P2 · open | 直接 #源码与证据 后 Tab 四次，三宽 RUN 下余量分别为 −4.203、−3.516、−4.172px，run/open/close/forward 相同。L542 的 8px 留白限于 scripting:none，启脚本时已达滚动极限。黑灰轮廓底线完全落出画面，违反 D04，不可记为非门禁残留。两编号同因。 |

## 授权与版本

| 运行 | 页面整改预算 | 结果 |
|---|---|---|
| [原运行](blocked-20261215/blocked-20261214/run.json) | 3/3 | S7 Blocked，I15、I16 |
| [第一次追加](blocked-20261215/run.json) | 1/1 | I15、I16 已关闭，因 [I17](blocked-20261215/reports/noscript-adjudication.md) 停在 S7 |
| [mbi-01A-noscript-20261215](run.json) | 1/1 | I17 经重建与双审关闭，启用脚本时的 RUN 焦点框裁切仍待处理 |

旧记录逐字节保留。历史仓库相对链接分别按[第一次追加](https://github.com/linko-zhao/modern-backend-infrastructure/tree/7ca68cd125992300cc5c309f8ec25fc90acd0683c73af0392000901be3344daf/docs/acceptance/01A)和[原提交](https://github.com/linko-zhao/modern-backend-infrastructure/tree/3ef2c3f074bde6beaa1ab1cbba3af8bc84d5b818c9a68c58c91a17127feddb0c/docs/acceptance/01A)解析。S1 重新核对前置、主线、候选 15 项输入及已封存的 S1–S5。[教学审查](blocked-20261215/blocked-20261214/reports/teaching-4f1aa78447dc.json)和[技术审查](blocked-20261215/blocked-20261214/reports/technical-2355743d1bd0.json)仍对应同一 Content Ready 候选。保留教学建议 T-DING-01 和上版视觉建议 V01 的原始记录。见[页尾焦点框专项裁定](reports/outline.md)。本次未改正文、图解、Source v1、绑定、实验、脚本、固定 LDS v0.1.0 或正式入口。

| 对象 | 标识 |
|---|---|
| main | `db9ad7446cca6ba318b12106ace68177161a53cd09b09c55bdbaf82aa7043403` |
| 候选提交 | `822aae37a10acb4384746e0555433e4c024c9821e391d664de631f20adaec186` |
| 候选 ID | `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` |
| 重建提交 | `d9b78bb347d046527b9bc444ce9dea33b162fd1309f6d170ff7d17c9b1cfbdf6` |
| 当前页面 ID | `c92f47ae75a0a57536802c5adf6758e23dc73a16e2569fe08367ff0f67e7ff7b` |
| 当前 HTML SHA-256 | `b659e0d3fb17770dd94e7acbffe543c7dd57ea6f2edc535993248071d03324d2` |
| 字节数 | 148474 |
| 运行记录 SHA-256 | `231c9011a8cbb1181e9c11bcfb4807eab25e031672fe1b7024ccce3802628680` |

## 证据与复核

将[原始证据包](evidence.zip)和所有截图包解压到同一目录。报告中的相对路径从 `mbi-01A-noscript-20261215/` 起算。收件记录、脚本与命令保留于证据包。旧页复现材料位于包内 `before/`，工程验证位于 `code-review/`。两次预检派工映射见 `authorization/preflight-dispatch-map.json`，首次因环境中断没有结论，只有重派结果入账。双仓比对脚本、日志与输出保存在 `parity/`，不含临时 Git 仓及缓存。原运行材料位于 [blocked-20261215](blocked-20261215/)。在本目录运行 `sha256sum -c SHA256SUMS` 可校验交付文件。

[截图包 1，326 张](captures-01.zip) · [截图包 2，352 张](captures-02.zip) · [截图包 3，307 张](captures-03.zip) · [截图包 4，287 张](captures-04.zip) · [截图包 5，164 张](captures-05.zip) · [截图包 6，94 张](captures-06.zip) · [截图包 7，210 张](captures-07.zip) · [截图包 8，39 张](captures-08.zip)

由同一 Codex 主控在仓外执行一次性[锁交接与授权核查](reports/bridge-review.md)，保留旧运行、冻结新预算并调用仓内 Session 派发整改。触发追加授权的操作未实现为通用 CLI 子命令。后续收件、构建、双审汇合与阻断由现有生产入口核验，派工回执按平台实际返回登记，无平台签名。仓外脚本是本次记录，禁止重复初始化。原环境可用 `python3 scripts/course.py status --root /workspace/work/supplement --run mbi-01A-noscript-20261215` 查询。跨环境请依据封存文件、版本和摘要复核。

# MBI M2-07 B 隔离整改夹具

L1 三案只演示如何核客户端、入口、API、主库的证据关系。预期教学章、普通子节的归属、原始附件字节与解析预览 E 固定在 `expectations.json`。D03 先把普通 H3 对应到正文中前一 H2，核对预定的教学章顺序、子节归属和目录真实链接。D04 在子节与讲义处核对实际唯一当前项。D07、T10 按第七批 E05 从正文起点或 Header 唯一的讲义快捷入口实测，核对同页 summary、键盘聚焦、收起和无脚本手动展开。正文有真实的静态判断卡、合成数据和三道可直接阅读的题干。

## 构建和浏览器回归

先在隔离目录准备并验证要测试的 Toolkit CLI。以下命令使用绝对 CLI 路径和新的仓外输出。加 `--legacy` 可用正式 1.0.0 验旧配置。再直接以 1.0.0 读取当前 `render.json` 可验证新增字段拒绝。构建在隔离输出内封存实际 Toolkit dist、vendor、依赖树及包元数据，记录真实 CLI 版本、含 LDS 版本的帮助、输入全树和四形态产物全树。独立取证时先保存 build.json 的 SHA-256。

```sh
node scripts/m2-07-b-build.mjs "$CLI" "$CANDIDATE"
MBI_PLAYWRIGHT_MODULE="$PLAYWRIGHT" MBI_BROWSER_EXECUTABLE="$CHROME" \
  node scripts/m2-07-b-browser.mjs "$CANDIDATE/build.json" "$HEADLESS_EVIDENCE" full
DISPLAY="$X11_DISPLAY" MBI_NATIVE_INPUT="$X11_INPUT" \
  MBI_PLAYWRIGHT_MODULE="$PLAYWRIGHT" MBI_BROWSER_EXECUTABLE="$CHROME" \
  node scripts/m2-07-b-browser.mjs "$CANDIDATE/build.json" "$NATIVE_EVIDENCE" native
node scripts/m2-07-b-verify.mjs "$NATIVE_EVIDENCE/report.json" "$CANDIDATE/build.json" "$BUILD_SHA256"
node --test tests/test_m2_07_b_evidence.mjs
```

`full` 覆盖四形态、320/390/768/1440 CSS px 与脚本开关。F01 在 320/1440 采集 350/1250ms 原始历史轨迹。增强单页另核工作台与 LF 四通道。有头模式通过所供 X11 辅助工具实施真实切页、读系统剪贴板及浏览器原生 200%。`native-workbench` 可单独复验有头工作台和原生缩放。按钮取证对照原件，DOM 与 Range 各对照 E；Selection 只对绑定的 A2 环境和已记录操作启用末 LF 例外。每次诊断新建输出目录，原始下载、剪贴板与 `report.json` 留存。顶层退出值为 0（PASS）、1（FAIL）、2（BLOCKED）；具体未执行及不适用在子项记录。复算从固定计划、原始度量与实际字节出发，核对必需键和首败。缺少合格的独立入口时，依赖它的 F01 标 NOT RUN，旧深链仍独立取证。若浏览器自动化未能观测真实后台，保留 BLOCKED，原生 X11 直接启动 Chrome 的工具与实测日志另存。

目前可用的 Toolkit 折叠接口生成正文入口。现有普通 H3 保留深链，Toolkit 将其纳入目录时，D03 和 D04 继续按真实链接和高亮判定。第六批封存报告用对应提交的原验证器回读。单页技术检查和本夹具成绩属于实验候选。正式 T12、课程准入及交付保持原 Draft 门禁。历史 #72 的 50 格 MBI-05 首败、S3 Blocked、三席实页 FAIL 和 S8 拒交沿用原运行身份；本夹具输出另存，供独立重新取证。 [#65](https://github.com/linko-zhao/modern-backend-infrastructure/issues/65) · [Draft #72](https://github.com/linko-zhao/modern-backend-infrastructure/pull/72)

旧 smoke 的历史预检继续接受原 Toolkit 格式。隔离新样例可为同一增强单页显式传入 MBI_M2_07_B_BUILD，按固定教学目录期望核对，且不能与 MBI_PAGE_PACKET 同时启用。

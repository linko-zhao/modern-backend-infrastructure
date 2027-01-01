# MBI M2-07 B 隔离整改夹具

L1 三案只演示如何核客户端、入口、API、主库的证据关系。预期教学章、普通子节的归属、原始附件字节与解析预览 E 固定在 `expectations.json`。页首正文快捷、顶部 Header 入口、讲义子树排除、普通子节高亮分别判定。正文有真实的静态判断卡、合成数据和三道可直接阅读的题干。

## 构建和浏览器回归

先在隔离目录准备并验证要测试的 Toolkit CLI。以下命令使用绝对 CLI 路径和新的仓外输出。加 `--legacy` 可用正式 1.0.0 验旧配置。再直接以 1.0.0 读取当前 `render.json` 可验证新增字段拒绝。构建日志记录真实 CLI 版本、含 LDS 版本的帮助、输入摘要和四形态入口摘要。

```sh
node scripts/m2-07-b-build.mjs "$CLI" "$CANDIDATE"
MBI_PLAYWRIGHT_MODULE="$PLAYWRIGHT" MBI_BROWSER_EXECUTABLE="$CHROME" \
  node scripts/m2-07-b-browser.mjs "$CANDIDATE/build.json" "$HEADLESS_EVIDENCE" full
DISPLAY="$X11_DISPLAY" MBI_NATIVE_INPUT="$X11_INPUT" \
  MBI_PLAYWRIGHT_MODULE="$PLAYWRIGHT" MBI_BROWSER_EXECUTABLE="$CHROME" \
  node scripts/m2-07-b-browser.mjs "$CANDIDATE/build.json" "$NATIVE_EVIDENCE" native
node --test tests/test_m2_07_b_evidence.mjs
```

`full` 覆盖四形态、320/390/768/1440 CSS px 与脚本开关。F01 在 320/1440 采集 350/1250ms 原始历史轨迹。增强单页另核工作台与 LF 四通道。有头模式通过所供 X11 辅助工具实施真实切页、读系统剪贴板及浏览器原生 200%。`native-workbench` 可单独复验有头工作台和原生缩放。按钮取证对照原件，DOM 与 Range 各对照 E；Selection 只对绑定的 A2 环境和已记录操作启用末 LF 例外。每次诊断新建输出目录，原始下载、剪贴板与 `report.json` 留存。顶层退出值为 0（PASS）、1（FAIL）、2（BLOCKED）；具体未执行及不适用在子项记录。

目前可用的 Toolkit 折叠接口生成正文入口。顶部导航和普通子节与一级教学章的映射以实际成品证据单列。单页技术检查和本夹具成绩属于实验候选。正式 T12、课程准入及交付保持原 Draft 门禁。历史 #72 的 50 格 MBI-05 首败、S3 Blocked、三席实页 FAIL 和 S8 拒交沿用原运行身份；本夹具输出另存，供独立重新取证。 [#65](https://github.com/linko-zhao/modern-backend-infrastructure/issues/65) · [Draft #72](https://github.com/linko-zhao/modern-backend-infrastructure/pull/72)

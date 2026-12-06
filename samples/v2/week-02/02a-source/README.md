# 02A V2 独立样板源（#8）

正式 V1 仍是 lessons/week-02/02a.html。本样板独立输出到 [../02a.html](../02a.html)，不计入发布进度，不修改根 index。教学来源 [#6](../../../../docs/v2/02a/README.md)，[真实记录 #7](../../../../docs/v2/02a/evidence/README.md)，[V1 回归契约](../../../../docs/v2/02a/validation.md)。

从仓库根目录执行：

```sh
python3 -B samples/v2/week-02/02a-source/prepare.py
node scripts/build-lesson.mjs --source samples/v2/week-02/02a-source/lesson.json --output samples/v2/week-02/02a.html
node scripts/test-02a.mjs
python3 -B docs/v2/02a/evidence/test-evidence.py
node scripts/test-template.mjs
# 可选真实浏览器（安装方法见 templates/lesson/README.md）
node scripts/smoke-lesson.mjs samples/v2/week-02/02a.html --02a
```

prepare.py 读取受审查的 #6 Markdown、#7 实际归档摘要/manifest/公开案例；用限定 Markdown 方言生成 lesson.json 与静态片段，固定源链接保留到已知提交。图示 `*-graph.html` 与 model.js 为手写源，不由 prepare 覆盖。生成文件一并纳入版本方便审阅，测试检查重新生成字节完全一致。完整源码通过已固定的研究行链接（需主动联网）查阅；理解不依赖这些链接或网络。工作台模型沿用 V1 的 simulate 算法与选点，UI 只读取当前快照；真实证据由构建内嵌静态摘要且不参与模型计算。

#8 本地运行：144 配置、2216 个采样快照逐一与冻结 V1 JSON 相同；九个典型场景、差值与复习卡、77 条固定行链接通过检查。原始真实数据由 #7 归档，无本轮新增中间件实测。真实浏览器在 CI 独立运行（本机 sandbox 内 Chromium 启动失败）。最终验证结果另见提交及 Issue #8 评论；#9 再统一入口和迁移验收。

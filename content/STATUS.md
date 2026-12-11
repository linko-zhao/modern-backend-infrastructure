# Markdown 内容进度

| 课号 | 内容状态 | 所有者复核 | 工程实验 |
|---|---|---|---|
| [02B · 订单读取证](02B/content.md) | Content Ready（[独立复审通过](02B/review.md)）；未发布 | 教学深度及可读性复核通过 | Redis 局部 L2：既有 CI 归档；完整订单读链路 L3：未运行 |

此表只汇总 Markdown；每课实际生命周期见 `lesson-source.json`。正式发布唯一依据是 [index.html](../index.html) 的 `published-lessons`；本表不参与 Toolkit 发布 Adapter，不让 Draft 或 Reviewed 抵扣未满足的前置。内容就绪、真实工程证据和正式发布分别核对。

[02B 接入验收记录](../docs/markdown/02b-acceptance.md)列出固定 SHA、重跑及阻塞检查。

## 安装与验证

要求 Node.js 22+。从 [Toolkit #18 固定交付](https://github.com/linko-zhao/learning-toolkit/issues/18#issuecomment-7587953455) 取得完整离线包（或从锁定源码按交付说明重建）。不用 `main`/`latest`。在课程根目录执行，`PACKAGE` 指向已解包目录：

```sh
expected=$(node -p 'require("./toolkit/learning-toolkit.lock.json").manifest_sha256') &&
printf '%s  %s\n' "$expected" "$PACKAGE/release.json" | shasum -a 256 -c &&
node "$PACKAGE/bin/learning-toolkit.mjs" install --package "$PACKAGE" --project . --format json &&
cmp toolkit/learning-toolkit.lock.json learning-toolkit.lock.json &&
node .learning-toolkit/bin/learning-toolkit.mjs verify --project . --format json &&
node .learning-toolkit/bin/learning-toolkit.mjs validate --profile . --lesson content/02B/lesson-source.json --format json
```

[固定锁](../toolkit/learning-toolkit.lock.json) 是仓库承诺的首装锁；根目录同名锁是安装器的本地状态，不纳入版本控制。新检出不预置本地锁或工具，安装器在两者都存在时才能校验重装。`cmp` 不一致时停止，不用新锁覆盖仓库固定锁。

## 单课交付

1. 读最新 main 的正式清单、[Profile](../learning.yaml) 声明的全部权威文档及本表。依路线选最早尚无内容且未发布、前置满足的授权课程；有冲突就停止，不跳课。
2. 用已安装的 `lesson-author` 研究固定源码、推导设计、交付一节 Draft。验证时把 `validation.command` 的基础 argv 加上 `--lesson content/<课号>/lesson-source.json`，不执行外部 Profile 任意 argv。保留实际证据与未执行项。
3. 由独立上下文运行 `lesson-review`；将通过报告和摘要绑定到同一候选后再记为 Reviewed。所有者复核可读性、教学深度及未验证边界后才可批准 Content Ready；失败不推进进度。
4. 不生成 HTML、不改正式清单或历史课程，不恢复日更；等共享生产闭环验收后再另行申请授权。

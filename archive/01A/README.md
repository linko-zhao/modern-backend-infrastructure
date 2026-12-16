# W01 · 01A 历史验收归档

当前冻结入口见 [LDS 0.3.0 基线](../../docs/acceptance/01A/README.md)。本目录保存先前的离线预览与验收原件，包括被阻断的迭代、运行与报告、校验清单、证据和截图。原始 README 以当时目录为准。

| LDS | 原路径（相对仓库根） | 归档位置及记录 |
| --- | --- | --- |
| 0.1.0 | `docs/acceptance/01A/verified-lds010/` 整树 | [lds-0.1.0/](lds-0.1.0/README.md)，含原有 `blocked-runfocus/` 及下级迭代 |
| 0.2.0 | `docs/acceptance/01A/` 下其余旧文件，保留各子路径 | [lds-0.2.0/](lds-0.2.0/README.md)，含预览、分卷证据、独立工程包及旧校验清单 |

`docs/acceptance/01A/reports/` 的[教学](../../docs/acceptance/01A/reports/teaching-cfc2297931ec.json)与[技术](../../docs/acceptance/01A/reports/technical-a27f39f774f4.json)报告由当前基线复用，保留在原位。v030 两份前序运行分卷的现行路径见[恢复说明](../../docs/acceptance/01A/README.md#恢复-v030-运行证据)。

## 原布局与校验

LDS 0.1.0 可在归档目录及各自带 `SHA256SUMS` 的子目录执行 `sha256sum -c SHA256SUMS`。LDS 0.2.0 的原清单还覆盖原位两份复用报告和旧的 `verified-lds010/` 相对路径。使用完整 Git 历史，在仓外恢复归档前的检出以核对该清单或解析旧 README 的仓库相对链接：

```sh
(
  set -eu
  temp="$(mktemp -d /tmp/mbi-01A-history.XXXXXX)"
  git worktree add --detach "$temp/repo" 3105fbbf7169e7acef30d0a18105c06c46e28216de56d46a1e14823cef536b71
  (cd "$temp/repo/docs/acceptance/01A" && sha256sum -c SHA256SUMS)
  printf '%s\n' "$temp/repo"
)
```

查阅后可用 `git worktree remove <仓外检出路径>` 移除该检出。LDS 0.1.0 的历史相对链接也可按[当时记录引用的提交](https://github.com/linko-zhao/modern-backend-infrastructure/tree/caf94b029c3983b6bc490b9cef4df1128909787c6c5e552a1135c3c62c110a44/docs/acceptance/01A)及各轮的固定版本解析。

历史 vendor lock 与 ZIP 可从以下提交的 `vendor/lds/` 原路径读取。回查时将同版本锁和 ZIP 一并取出，以该提交的验证工具校验。

| LDS | 固定 Git 提交 | 原 ZIP |
| --- | --- | --- |
| 0.1.0 | `994dce02e044d7a255e7699beae15e11faed6ee09f5c2282564628bd96069cda` | `learning-design-system-0.1.0.zip` |
| 0.2.0 | `7c964b6c4b62c674615ae7672af2ced13011b3def31f206f5120a64694cf9c81` | `learning-design-system-0.2.0.zip` |

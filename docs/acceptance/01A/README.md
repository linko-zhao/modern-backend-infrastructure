# W01 · 01A《超时以后，订单到底成功了吗？》

**内容 1.0.0 · LDS 0.3.0 · Frozen · 未发布（Unpublished）**。独立 S8 已完成，构建为 Built，页面为 Verified，仅交付离线预览。正式目录仍为 0/96。

- [冻结清单](baseline.json)登记候选、页面、原始构建提交与 SHA-256。
- [教学正文](../../../content/01A/content.md)及[内容复审](../../../content/01A/review.md)对应同一候选。
- [独立离线预览](v030/MBI-01A-LDS-0.3.0.html)可下载后在浏览器直接打开。[构建、功能与视觉记录](v030/README.md)和[S8 交付报告](v030/reports/delivery-63bd4b73bf83.json)保留原始证据及结论。
- [历史归档](../../../archive/01A/README.md)登记 LDS 0.1.0、0.2.0 的原路径及固定 Git 引用。

证据等级为 L1 教学推演，L2 未取得，L3 未执行。S8 记录原生 200% 缩放的实测，后台暂停仅以模拟可见性事件核验。原页面整改累计 3/3，内容整改 0/3。

## 重建离线预览

在仓库根目录执行。依赖按锁安装，预览输出到新建的空仓外目录。完整构建检查见 [Markdown 转换契约](../../markdown-render-contract.md#构建与校验)及[领域规则 S6](../../production/domain.md#s6-构建与静态检查)。

```sh
(
  set -eu
  npm ci
  out="$(mktemp -d /tmp/mbi-01A-build.XXXXXX)"
  node scripts/build-lesson.mjs --source content/01A/content.md --output "$out/01A.html"
  python3 -B scripts/validate-lesson.py "$out/01A.html"
  cmp "$out/01A.html" docs/acceptance/01A/v030/MBI-01A-LDS-0.3.0.html
  printf '%s\n' "$out/01A.html"
)
```

## 恢复 v030 运行证据

在仓库根目录执行，按顺序解压到新建的仓外目录。v030 分卷补充早期证据并覆盖运行快照。

```sh
(
  set -eu
  base=docs/acceptance/01A/v030
  prior=archive/01A/lds-0.2.0
  (cd "$base" && sha256sum -c SHA256SUMS)
  out="$(mktemp -d /tmp/mbi-01A-evidence.XXXXXX)"
  for part in 01 02; do
    unzip -oq "$prior/evidence-$part.zip" -d "$out"
  done
  for part in 01 02 03 04 05; do
    unzip -oq "$base/evidence-$part.zip" -d "$out"
  done
  cmp "$base/run.json" "$out/mbi-01A-lds020/run.json"
  printf '%s\n' "$out/mbi-01A-lds020"
)
```

封存的 [v030 复核说明](v030/README.md#复核)按验收时的目录布局编写。当前归档布局使用上方恢复命令核对快照、报告和产物摘要。

完整 CLI `report` 使用原检出路径、`/workspace/work/runs` 和原构建环境。归档后已在原构建提交和工具链上用恢复的证据执行只读回放，返回 S8 Completed（preview delivery），23 份任务报告均通过核验。

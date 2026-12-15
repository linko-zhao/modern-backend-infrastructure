# 首课独立预览对照

[MAR 封存版本](https://github.com/linko-zhao/mini-agent-runtime/tree/65c97cb0345a5c7ffcfa3bbe91b83470afacb9e1/docs/acceptance/L01)与 [MBI 当前验收](README.md) 对照。摘要均为 SHA-256。此表接续[原始对照](blocked-runfocus/blocked-20261215/blocked-20261214/dual.md)，历史记录按各自开工版本解释。

| 项目 | MAR L01 | MBI 01A |
|---|---|---|
| 当前运行 | `mar-20261214` | `mbi-01A-runfocus-20261215` |
| 内容候选 | `7c3f49c6458572b47ba173604f403ee63bfa8e39f48d111097b932db4742a7f9` | `da6fe34b73f29708b68ec00d4c079bee902eeac67ae683413d7db2210557da47` |
| 页面 | `16ed92b8a05573a824f3307fecf01b63f4a3b327e53735489f3f4c1f8e0cd5f2` | `d34ae14172ba6af8eef94b0c5626bd2bc3c70de82b3f239421bb62640192f07a` |
| 内容 | `Content Ready` | `Content Ready` |
| 构建 | `Built` | `Built` |
| 页面验收 | `Verified` | `Verified` |
| 交付运行 | `Completed` | `Completed` |
| HTML 摘要 | `c81e9064420790195cdb7a8b87846e6f2105d69ade6ca676dfe83f95ccf24aba` | `9680ae8a047e85a6c473fd384ab039cc154302320a481edafde29ca8f78edf24` |
| 运行记录摘要 | `13f133ad7690ec2334f5eadff9e8d54514a27b530bd9df3056a86ddfb123e909` | `dfd1d941f0b5860c64a8e4acab71747dc1ef2eccdf2cc6454ff155bfa8d79f73` |
| 内容整改次数 | 1 | 0 |
| 页面整改次数 | 2 | 原 3 次，另有三次各自单独授权的 1 次整改 |
| 正式发布 | 未发布 | 未发布 |
| 领域实测边界 | 固定输入与 Go 观测，未连接远程模型 | L1 教学推演，未取得 L2、未执行 L3 |

## 已实现并验证

两个仓库使用本地 Python 入口派发任务、核验回执、证据与状态，分别执行自己的 Builder 和浏览器检查。预览交付依次要求独立内容双审、可复现构建、页面功能与视觉双审、独立交付核查。

[原始回归和版本说明](blocked-runfocus/blocked-20261215/blocked-20261214/dual.md) · [两仓对照数据](blocked-runfocus/blocked-20261215/blocked-20261214/final-regression/comparison.json) · [用例覆盖边界](blocked-runfocus/blocked-20261215/blocked-20261214/regression/coverage.md) · [本轮独立对照](reports/parity.md) · [本轮自动化核查](reports/automation.md)

本次两仓各复跑 44 项 CLI 回归，916 行状态轨迹逐字节相同。102 条契约用例中 77 条可与实际控制器直接对照，25 条未完整覆盖。旧版封存的 914 行对应当时的版本。最新复跑证据在 [证据包](evidence.zip) 的 `parity/` 下。MBI 领域回归以 [隔离构建说明](../../production/mbi-cli.md) 为准，生产检出不直接运行 npm test。

MBI 本次只变更 RUN 页尾焦点呈现与专项测试，未改两仓通用执行器。前三次 MBI 运行达到各自预算后保留 Blocked。新运行重新核验 Content Ready，修订 CSS 后重建，页面必须重新通过两席实测。四次 MBI 运行都保留原始结论。

## 使用与限制

查看当前记录可用下列命令。运行根和实际运行凭证须与原环境一致。跨环境复核使用封存包。

```sh
# MAR
python3 scripts/course.py status --root /workspace/work/runs --run mar-20261214
# MBI
python3 scripts/course.py status --root /workspace/work/supplement --run mbi-01A-runfocus-20261215
```

新任务依照 [MBI 主控手册](../../production/controller.md)或 [MAR 主控手册](https://github.com/linko-zhao/mini-agent-runtime/blob/65c97cb0345a5c7ffcfa3bbe91b83470afacb9e1/docs/production/controller.md)准备真实交接。独立派工、专业判断、整改与新增授权衔接依赖 Codex 主控。此次未验证在全新机器和主控上从头接续。尚未接入外部常驻执行器、自动选题创作、正式发布或定时生产。

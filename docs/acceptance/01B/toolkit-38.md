# Learning Toolkit #38 · W01 01B 复验入口

|输入|固定值|
|---|---|
|课程|[linko-zhao/modern-backend-infrastructure](https://github.com/linko-zhao/modern-backend-infrastructure)|
|取档提交| `d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b` |
|候选 ID| `bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9` |
|正文| `content/01B/content.md` |
|资源根| `content/01B/` |
|可选增强| `content/01B/render.json`，仅增强组显式传入 |
|工具|[learning-toolkit](https://github.com/linko-zhao/learning-toolkit/tree/ef1cd1b9b98465d050451ad2f1ec91ba2d6fdd9e3e3961125fd7b404382e4fb3) · `ef1cd1b9b98465d050451ad2f1ec91ba2d6fdd9e3e3961125fd7b404382e4fb3` |
|[作者规范 1.0](https://github.com/linko-zhao/learning-toolkit/blob/ef1cd1b9b98465d050451ad2f1ec91ba2d6fdd9e3e3961125fd7b404382e4fb3/docs/authoring.md)|SHA-256 `7ee0b18ff44751eaed32ad922f3a17415518b1590e939f92708bb4f2cbb125f5` |

使用 [inputs.sha256](inputs.sha256) 校验全部原生输入。另见 [candidate.json](candidate.json) 中的实验原件与研究依据。取档提交固定教学字节，后续验收记录提交不参与转换。复验者可将本目录的清单另存到课程取档目录外，在取档根运行以下命令。

```bash
sha256sum -c "$MANIFEST"
```

## 读者应能完成什么

1. 从 01A 提出两条可被推翻的历史。无配置与禁用脚本时，按四层顺序读甲乙丙、检查两批记录、填写诊断卡并对照完整答案与讲义。系统图和时序图在本地可读。附件保持原名和字节。
2. 增强组可以跳过预测，也能先写「未知」。回退保留预测并清判断，换案与复位清除状态。依次核对甲未提交、乙已提交、丙未知。脚本失败时继续用静态记录。源码与证据预览可独立展开。
3. 以 B2 首次 504 为例，按轮、购买键和尝试号检查同一事务的订单和待办。before 首读 0/0，第二次创建 4。after 首读 1/1，第二次仍为 5。异载只应报冲突，恢复用新键。B1 原报五组均不完整，禁止把缺失当零、把后补当准时或把未发当失败响应。
4. [实验记录](experiment.md) 分开课程 L3、离线 L2 和工作台 L1。17 次实发只支持隔离拓扑中的正确性对照。未测提交确认丢失、崩溃恢复、复制、生产流量和性能。未证明入口日志为何晚到。未执行上游全套测试。

## 适配记录

本课使用新版公开接口，未迁移归档课，也未启用历史 Profile、Worker、Source v1、LDS 构建或旧页面回归。保留课程 T、适用的 D、证据和独立审查要求。作者规范的「默认单文件」与「绑定须显式」分别测试，不假定同目录自动加载。增强可收起答案，普通路径依靠分章和读者主动遮挡。初审发现工作台空预测阻塞且未提供故障条件，按 T07 修订；这属于课程逻辑。构建与页面差异见[验收入口](README.md)。本清单不代表工具发行认证，未向外部仓库写入。

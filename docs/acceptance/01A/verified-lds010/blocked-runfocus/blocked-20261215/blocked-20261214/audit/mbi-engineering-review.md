# MBI 工程实现独立审查

**结论为阻断。** 对照 production 1.0.0 和 /workspace/work/contract.md。初审至复核期间实现有变化，以文末复核哈希为准。仅审工程及契约，未接触真实运行、候选、构建或内容审查报告。未派生任务。复核以临时 Git 仓和本地 CLI 子进程进行，身份、浏览器、课程原件和构建器均为测试夹具。Source 测试使用真实 MBI 适配器和临时 01A 数据。测试脚本复用了 tests 中的 Run 和 AdapterTests 夹具。公共套件仍在修改，本记录不代表整套测试结果。

## 本版未关闭

**P0，S6 构建失败后可在零轮次变更构建器并获 Built。** 对应 README.md 的 S6、整改规则 2 和 3、records.md 的轮次与断点。course_engine.py 288–302 将失败写入 evidence/build.json，course.py 633–635 只在成功返回后登记摘要，604–618 可直接重派。复现见 E.test_builder。使第二次构建退出 1，命令退出 3，任务 artifacts 为空。直接将 tools/builder 从 fail 改成 fixed 并提交，用失败任务 --retry 'builder fixed'，新构建者 --execute 和 --collect 均成功。实际 Built 且 page.used=0，没有 page-fix 和 fix 决策。应在尝试失败时将执行日志与原输入绑定到断点。仅在输入不变、故障排除有证时允许免费重试。输入缺陷应先查因、计费派工，S6 无页时 pageId 取 null，已有预览保持原字节。

**P1，止险和实测证据仍依赖主控逐一核实。** course.py 483–493 接受仅含 I1 的文本作为 P0 止险证明，E.test_p0 初审实测派出 content-fix，used=1，复核代码判据未变。course_engine.py 204–220 对截图只看签名及 IDAT/IEND 字符串，日志只验非空和摘要。测试使用 1×1 PNG、单行 fixture 和布尔值即可完成模拟流程，不能据此声称真实浏览器已完成。主控手册已明确实质复核属主控职责。建议对可机械检查的止险动作、时间、对象、证据引用和截图/视口、smoke 退出结果建立可复核关联。

**P1，Source v1 状态迁移和独立构建检出存在操作缺口。** course.py 363–373 仅承认原始元数据或最终 Content Ready 投影。按 mbi-cli.md 如先提交 reviewed 再恢复，可能触发 S3 退回，直接生成最终字节则未要求两步迁移证据。纯内容交付成功后如状态还原为冻结 draft，audit 先走原摘要相同分支，不重跑 583–590 的交付检查。建议持续核验当前持久化状态、转换记录及变更前后摘要。另案，mbi-cli.md 要求全新隔离检出执行 S6，course.py 315 绑定首次检出的绝对路径，跨检出执行会报 different repository。应明确全程使用同一获准的隔离检出，或提供校验等价检出的交接机制。

**P1，冲突处理和接管不完整。** 同仓新运行在不同记录根被拒，初测 E.test_lock 得 lesson busy，未创建第二份 run.json。显式错误 controller 被拒且原记录字节未变。但同一运行未传 controller 可写，owner 只比较运行路径，未对比锁中持有者及基线。无新旧主控交接入口。S1–S3 前置失败没有可恢复的独立写入入口。前置证据被换后要求重做或还原，但 prerequisiteFault 持久化后阻止 recover，旧锁仍存。见 course.py 126–130、306–321、394–400、665–671。接管时应核实原主控已停止并留存交接，不能靠清锁绕开。

## 已复核关闭的初审发现

| 隔离探针 | 初审实际结果 | 复核实际结果 |
| --- | --- | --- |
| E.test_seal | --execute 后将两份 HTML 与 build.json.outputs 同时换成匹配的新字节，收件通过并记 Built | 拒收 missing or modified execution evidence，buildStatus 为空 |
| E.test_budget | 内容一轮用尽 P1 仍开，直接提交第二版再 resume，自动重冻并可经复审 Completed | 退出 3，S3，resolve open issues before refreezing，used=1 |
| E.test_merge | 同位置和问题的 P3 suggestion 与 P0 open 汇合为 P0 suggestion，替换技术席后可 Completed | P0 open，拒绝 retry，要求止险 |
| E.test_source | 真实适配器用合成 Source v1 仅内容交付，draft 可 Completed | 仍为 draft 时交付被阻断 |
| E.test_matrix | S1 矩阵追加 technical 必做项未交仍进 S6 | S4 Draft，拒绝缺失 extra-required |
| E.test_completed | Completed 后误用 build 写成 Blocked，无待办 | wrong stage，原记录及 resume 仍 Completed |

在 /workspace 下执行以下测试。探针断言返回值并打印关键轴，E.test_builder 的成功表示缺陷可复现。执行时使用三个独立进程，脚本及夹具均在复核版代码上运行。初审仅表述已复现的结果。旧版脚本 work/mbi_engineering_probe.py 对应旧预期。

```sh
python3 -Bu work/mbi_recheck.py E.test_seal E.test_budget
python3 -Bu work/mbi_recheck.py E.test_builder E.test_completed
python3 -Bu work/mbi_recheck.py E.test_merge E.test_source E.test_matrix
```

## 版本证据

初审 scripts/course.py 为 30b18c611fb1082b3eb6fc5b223b5148974c013212db3386adb0597eb203725e。复核前后 scripts 与 tests 哈希相同。以下路径默认相对 /workspace/modern-backend-infrastructure。

```text
fc7050b443600e4fa6dd9b6d217ff7509783b8cf7973809333672ac4a00501ee  scripts/course.py
4230c1b64507f34392a80e2f27e1203bdb1b9091d8dcc3f9061823a08f230ebf  scripts/course_domain.py
8cb209fc9193b06c949033f8f952accb7d98015379ea4298bfffad2ad694f96d  scripts/course_engine.py
5b7e84634ec160f8163ac8d8be7f6fdf4f408d16f23c9d29c6d65df53728f003  tests/course_fixture.py
013354ef0b62a9334971ecca29e0c1445a3f0d1aeae7663d547fa264ff87494a  tests/test_course_cli.py
0efbdf5a465e0a6a877bc6068b52019af1db0f4fa2773deaa4e39f20aef1e99e  tests/test_course_domain.py
ee7fad72815239e9fd55a378e274bcc450a20f8807cc68881da33a775943348c  docs/production/controller.md
cdc3aeae082add396b4c04067aed3e3a9f4ee116deb7909ad9d8e9324f47a854  docs/production/mbi-cli.md
b5a6c79b4081b8682f4df932082ac0d5f545514a9ee2033c2afc142e784dbae8  docs/production/README.md
da877643852e700214f817edb7dfa6ae576853d2a0a7a13f1682346114330ce3  docs/production/records.md
ee89d21bd5ba735132aa3853dd16ae94aa66c3fe40dda301a17f56df000d42ca  docs/production/domain.md
0a8d2701e7b1f02b1b13509500efce8176fd936da282e4fa51297ee7dbe54197  /workspace/work/contract.md
63a25075e66669a558d27ea0943ab78aa82d9b9312eff908bef96fd4b7eae85b  /workspace/work/mbi_recheck.py
140631b9ddb263eeb670ee1ba5a0d854ab5409d62e953e59715cffc87033059c  /workspace/work/mbi_engineering_probe.py
```

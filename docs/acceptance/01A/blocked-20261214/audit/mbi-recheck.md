# MBI 工程独立复审 · production 1.0.0

**结论为阻断。** 复审固定于 `bdd8dcd6eae7c7d83c5b8b16dc8db79dd75ccd867ce57970833bd365382970f9`。S6 仍可在零轮次下更换失败的构建器并完成交付。另发现旧失败日志被替换后仍可完成交付。结论仅适用于该提交。

依据为 `/workspace/work/mbi-engineering-review.md`、同提交 `docs/production/` 的流程、记录契约、主控手册与 MBI 领域补充。用 Git 归档抽取脚本、测试、规则和必要工程文件，在 `/workspace/work/mbi-recheck-tmp/` 运行隔离测试。没有使用原仓的教学候选、实际运行、浏览器、派工凭据或预览。临时 Git 仓、身份、回执、课程、页面和审批均为测试夹具。没有创建子任务。

## 未关闭的阻断

### P0　先重派再改构建器可以绕过整改

对应 README 的 S6、整改规则 2–3 和 records 的轮次与断点。`scripts/course.py:834–840` 在申请重派时检查原输入，`725–740` 在重派时删除 `attempt`，`755–763` 在新任务实际执行时重新以现有输入建档，期间失去失败输入约束。

1. `Probe.test_retry` 使 `tools/builder=fail`，第二次构建退出 1，CLI 退出 3，保留失败证据且无页面。
2. 原输入不变时对失败任务使用 `--retry 'environment restored'`。仅凭一行原因即派出新构建任务。随后提交 `tools/builder=fixed`，登记新构建者，执行、收件和双审交付。
3. 实际 `Completed`、`Built`，内容和页面均为 0 轮。任务依次为 preflight、research、design、author、teaching、technical、build、build、functional、visual、delivery。没有 page-fix 或 fix 决策。见 `retry.log`。现有 test_07 拦住了先改输入再申请重派，未覆盖这个顺序。

建议在重派链上持续绑定失败任务、候选、输入清单和故障排除证据，登记回执、执行与收件时均核验。输入改变须按根因和写权计费整改。仅环境故障已排除且输入不变时允许免费重试。两种顺序都应成为回归断言。

### P1　派出整改后，S6 失败命令的原件不再逐项回读

`Extra.test_failed_log` 按 test_07 提交失败构建者的 `diagnosis.json` 和 `build.json`，收件派出 page-fix 后替换该失败任务 `evidence/command-1.log`。原摘要仍在 `issues[0].evidence`，已从任务 `artifacts` 消失。查询退出 0，随后修复、重建、双审和交付正常，实际 `Completed`，见 `extra.log`。`course_engine.py:318–324` 用来件覆盖先前登记的原件，`course.py:677–691` 将失败引用记入问题后删除 attempt，`371–435` 未逐一回读这些原件。建议单独永久封存每次失败的原始执行清单，在恢复、查询和收件时复验，包含失败的命令日志和局部输出。篡改应明确阻断。

## 原 P1 逐项结论

| 检查 | 结果与证据 |
| --- | --- |
| P0 止险 | 原弱文本入口已关闭。CLI test_02 拒绝只含短文本与问题 ID 的证明，结构化止险记录绑定时间、对象、问题与原件，引用被替换后阻断。动作是否真实仍由主控核证。 |
| 浏览器凭据 | 原 1×1 PNG、单行 fixture 以及结构化日志的错误退出码、HTML 摘要或缩放均被拒绝，见 browser.log。仍有 P1 缺口。`course_engine.py:259–263` 的纯文本回退只认 PASS 文本、浏览器字符串和退出码。直接调用 `browser_log`，同一段三行文本对两个不同 HTML 摘要都通过。外层另验 browser.json 与实际页面，但文字日志本身未绑定页面。建议将 MBI smoke 原始日志与 HTML 摘要、视口、命令及退出结果一并封存核对。真实操作、看图与隔离仍由主控核实。 |
| Source v1 状态投影 | 已关闭。真实 `course_domain.py` 配合临时 01A 和内容目标，按 Draft → Reviewed → Content Ready 每步分别提交和恢复，候选 ID 不变，保存两条迁移历史，交付 Completed。停在 Draft 时交付被拒，直接从 Draft 跳到 Content Ready 也被拒，交付后提交回 Draft 时 status 和 resume 都退出 3。见 draft.log、source.log、skip.log。适配器另验证 CRLF、嵌套状态和重复键。 |
| 隔离检出 | 已关闭。mbi-cli.md 已明确使用本次运行锁定的同一隔离检出，与 `course.py:339` 一致。 |
| 冲突、身份、接管 | 已关闭原复现。Recovery.test_lock_identity_and_documented_handoff 拒绝缺失 controller、错误持有者、错误基线和未停写交接，核证后可转移，原主控被拒。Extra.test_lock 在不同记录根发起同课运行得 lesson busy，原记录字节不变且无第二份 run.json。 |
| S1–S3 断点 | 部分关闭。已导入的 preflight 证据被替换时退 S1，恢复原件后回到 S4，不重复派工。初始导入时 `author` 结果为 fail 仍只返回退出 3 和 author failed，无 run.json 或课锁，见 Extra.test_early。当前手册界定为既有候选的整批导入，S1–S3 阶段独立失败记录和重新核证仍由主控组织。无法据此确认完整前置失败恢复能力。 |

## 对照与复现

- `Probe.test_diagnose` 篡改失败 build.json 后重试被拒，恢复原件并给出页面根因，派出 `page-fix`，pageId 为空且页面计一次。修复后重建、双审和交付通过。test_07 还核对已有有效预览的字节与历史均保留。
- 原先关闭项在本提交抽验。替换 HTML 与 build.json 后拒收。内容一轮耗尽，直接修改候选仍在 S3 阻断且 used 为 1。P3 与 P0 同处时按 P0 open 处理。S1 增加必检项而未交时停在 S4 Draft。P1 仅空提交退出 3，理由为 mandatory fix needs committed changes。旧探针 E.test_noop_fix 仍预期能通过，legacy.log 中该旧断言因拒收而失败。
- 运行环境为 Python 3.12.14、jsonschema 4.26.0、SHA-256 测试仓。契约回归退出 0，共 102 条 prod 决策。适配器 8 项、恢复 7 项、CLI 14 项全部通过，含 test_10 对 Completed 后误用 build 的幂等检查。首次提取的临时副本缺少根目录工程文件，补齐工程文件并提供合成的 review.md 与 lesson-source.json 后重新运行适配器全套。以上均为隔离验证。

在 `/workspace/work/mbi-recheck-tmp` 中使用下列命令。额外探针的成功表示复现了本文记录的行为，其中包括仍应修复的缺陷。

```sh
export TMPDIR="$PWD/tmp"
python3 -B docs/production/check.py
python3 -B tests/test_course_domain.py -v
python3 -B tests/test_course_recovery.py -v
python3 -B tests/test_course_cli.py -v
python3 -Bu probe.py
python3 -Bu draft.py
python3 -Bu extra.py
python3 -B browser_probe.py
python3 -Bu legacy.py E.test_seal E.test_budget E.test_matrix
```

```text
0553dd96b9fc31e817dab1e89286f9855ab06274e4dd6e4dd7bd6da4635b1b6b  scripts/course.py
4230c1b64507f34392a80e2f27e1203bdb1b9091d8dcc3f9061823a08f230ebf  scripts/course_domain.py
3312ff7cda81e68a182b795cfe9cdab100e9ae5158d01ee5b34caaa541a2629a  scripts/course_engine.py
8fe5e045637db6e3e5b9f0cf038a5ba4648dd62ff20321847b2dabd138db2b12  probe.py
04d7b73cfdef7d409be3a86e8fdbac342f7fb55a7d5b4e1b16991f47c2eef5de  extra.py
47506e89761977215cf949d668886c7038be0ed98d85b7665dbb6ec67f4b30c0  draft.py
502651f6fd66a1307e288a514080cf03790286f1bdc23e3216cb4b465787ced5  browser_probe.py
```

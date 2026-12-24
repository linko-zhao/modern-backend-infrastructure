# 01B 第一轮内容整改

输入见 header.json，修改见 change.diff。只改 content/01B 下 content.md 和 workbench/cases.js。候选重新冻结与两席独立复审仍待主控安排。

- P1 TE01、PREDICT-SKIP。旧版正文允许留空，三案实际在 0/4 按 Enter 均停住，按钮禁用且 move 拒绝动作。新版脚本 35–38、83–84、106、140–141 行改用「未预测」空项、按步骤边界限行，保留回退清答案及复位清预测的行为。离线逐案以未预测、预测未知、预测正确结论各走一次（丙后两轮同为未知），四层均可按 Enter 打开。甲未提交、乙已提交、丙未知，配对理由均获相符反馈。丙的两种反馈见 feedback0.png 和 feedback3.png。回退一步再前进验证结论与依据清空，退到起点保留预测，前进一步复位后仍是原案、未预测、0/4。
- P1 PREDICT-INPUT。旧版初始仅有案名与标识，无法据注入条件作比较。正文 134–140 行和脚本 33–35 行将共同条件、甲乙唯一变量和有条件的触发点放到预测前。对照 snippets/main.go 168–191 行，甲双写完成到调用提交之前，乙须 Commit 返回成功。是否命中仍需记录。丙为删证练习。初始面板不显示实际状态码、回滚或提交结果。before.png 与 after.png 对照，audit.py 核对两处输入段落一致。

## 复跑

本目录执行 bash run.sh before（输入为原候选）、bash run.sh after（修订后），分别生成离线单页，后者额外检查配置有无与两种输出模式。再执行 PLAYWRIGHT_BROWSERS_PATH=/workspace/scratch/browsers node test.mjs。审计从 /workspace/mbi 执行 python3 /workspace/scratch/native01b/tasks/fix1/audit.py。均退出 0，四组 check 无诊断，候选其余文件摘要未变，基线以来仅两处授权目录新增。逐项打开本地资源并核对锚点、配置唯一性。仅 S5 定向验证，未替代 S6/S7 或重跑实机实验。

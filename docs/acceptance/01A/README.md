# W01 · 01A《超时以后，订单到底成功了吗？》

**Verified · S8 完成**　[独立离线预览](01A.html) 下载后用浏览器直接打开。仅 L1 教学推演，L2 未取得，L3 未执行。正式发布仍为 0/96，未启动后续课程或调度。

[运行记录](run.json) · [文件校验](SHA256SUMS) · [上一版验收及历史阻断](verified-lds010/README.md)

[前置](reports/preflight.json) · [来源](reports/research.json) · [设计](reports/design.json) · [自检](reports/author.json) · [教学](reports/teaching-cfc2297931ec.json) · [技术](reports/technical-a27f39f774f4.json) · [构建](reports/build-e9b7e719f365.json) · [功能](reports/functional-b46b4e0eb277.json) · [视觉](reports/visual-a461b9f5700d.json) · [交付](reports/delivery-eed147a8ec9d.json)

## 阅读与操作

[首屏](screenshots/1440-top.png) · [订单系统图](screenshots/1440-map.png) · [504 对照](screenshots/1440-timeline.png) · [放大](screenshots/markdown-1366x768-original-1.png) · [实验](screenshots/1440-lab.png) · [结果](screenshots/1440-result1.png) · [窄屏时序](screenshots/320-timeline.png) · [手机工作台](screenshots/390-lab.png) · [页尾焦点](screenshots/markdown-320x900-focus.png) · [原生 200%](screenshots/markdown-zoom-200.png)

两图使用 280 单位宽的纵向画布，固有宽 350px。系统图保留节点与边标识，标清当前写入与未来投影。甲乙共用同一 600ms 截止线，按首次终态后、重试前的新会话读数区分结果。正文、订单回放、来源与实验原件保持不变。T07-01 作为 P3 建议保留。

## 离线连续滚动

功能席实测，长度单位为 CSS px。中心偏差取所有采样帧最大绝对值。最小字号按正文内实际图宽 × 15 / 280 计算，图宽依次为订单图和时序图。折叠目录按紧凑布局验收。

| 视口 | 帧数 | 吸附目录极差 | 中心偏差 | 系统图 / 时序图宽 | 最小字号 | 关闭回位偏差 |
|---|---:|---:|---:|---:|---:|---:|
| 1920×1080 | 141 | 0 | 0.0 | 350 / 350 | 18.75 | 0 |
| 1536×864 | 167 | 0 | 0.0 | 350 / 350 | 18.75 | 0 |
| 1440×900 | 161 | 0 | 0.0 | 350 / 350 | 18.75 | 0 |
| 1366×768 | 183 | 0 | 0.0 | 350 / 350 | 18.75 | 0 |
| 1280×720 | 193 | 0 | 0.0 | 350 / 350 | 18.75 | 0 |
| 1024×768 | 181 | 折叠 | 0.0 | 350 / 350 | 18.75 | 0 |
| 390×900 | 225 | 折叠 | 0.0 | 350 / 350 | 18.75 | 0 |
| 390×844 | 235 | 折叠 | 0.0 | 350 / 350 | 18.75 | 0 |
| 320×900 | 249 | 折叠 | 0.0 | 288 / 287.984 | 15.43 | 0 |

## 版本及复核

- 基线 `994dce02e044d7a255e7699beae15e11faed6ee09f5c2282564628bd96069cda`，工程与构建 `9e6cc9b5f556bc90d1db7c5cdfda40fc8915a35e9aaf2c24d8feb41f3a5f68fd`。
- 候选 `cd04ba7fd890701aea4078e95a4c8c6c98b6c2067c9335e6371839b8262dace4`，页面 `6f67498f11ad3f3ba3c3fe8e7b08ed26b1e582b83fe271bdd0ef5f3abc490f3c`。
- LDS 0.1.0 ZIP `3e724e782c93faa0575ed8d1bdb22e01ad6c8f836cc9193019b22f1c4977923a` → [0.2.0 正式版](https://github.com/linko-zhao/learning-design-system/releases/tag/v0.2.0) ZIP `54d36bc54af4c9c6b14a74d0bb7c7c8fd549b9b81a822049ca931079f67f5a12`。回滚须一起还原基线的锁、模板、构建输入与验证工具，详见工程包 lds/README.md。
- HTML 156714 字节，两次构建 SHA-256 均为 `99d46584e3f7335447083eefa499eecc70dc35e402e1ec8e5a7bb5e91c9a7a48`。运行记录 SHA-256 为 `37352e3121f810dcd5402de384395dd5166065221f732227c98de459192f059b`。
- 正式构建由独立构建席运行 `npm ci`、`python3 -B scripts/course.py build --controller /root --root /workspace/work/runs --run mbi-01A-lds020 --task build-e9b7e719f365 --execute`。命令、版本、独立输出及逐项日志见运行包 `tasks/build-e9b7e719f365/evidence/build.json`。仅在一次性副本内跑 npm test。功能验收按 [S7](../../production/domain.md#s7-页面验收) 和 [MBI CLI](../../production/mbi-cli.md) 复查。
- 工程阶段修复过期夹具参数及无普通图时的超宽负例误阻。原始失败与新席复验均保留。内容整改 0/3，页面整改 0/3。首次功能席误见历史摘要后停止，见 `tasks/functional-4b862ac8d081/evidence/isolation.md`。新席在隔离规范副本重新取证。原任务没有签署，重派未重置预算。

## 证据包

同类 ZIP 分卷分别解压到同一目录。报告引用以 `mbi-01A-lds020/` 为根。完整截图与帧在 `tasks/functional-b46b4e0eb277/evidence/` 及 `tasks/visual-a461b9f5700d/evidence/`。本地文件摘要与真实派工回执可回查，无外部平台签名。运行包保留失败与重派记录，排除未作为证据引用的临时浏览器配置目录。工程包另含升级、原图、故障样本、复审及测试记录，排除依赖、临时仓库及重复的上游 ZIP。

[evidence-01.zip](evidence-01.zip) · [evidence-02.zip](evidence-02.zip)

[engineering-01.zip](engineering-01.zip) · [engineering-02.zip](engineering-02.zip)

在本目录执行 `sha256sum -c SHA256SUMS`，可另在 verified-lds010 子目录校验原版。历史相对地址以原基线解析。

# 01B 独立构建复核 · S6

四组 check 和八次 build 均退出 0，返回 success=true、diagnostics=[]。首次产物整体移至仓外含空格和中文的新目录，跟第二次的独立输出做 `diff -r`，包括隐藏清单在内的 77 件完全相同。未修补产物。此处只判构建与静态检查，页面操作、真实可读性和交付另验。

## 固定输入

- 课程提交 `d2f5648d239f4acdc836c495ace058cf30896c71007c237b8b7ab8587167b22b`。取 candidate.json 去掉 candidateId，依 records.md 对键排序并紧凑编码复算 `bb820ce6cbea08dd445887e1154f12e35d147f96878c4b029a43d0d931bebfe9`。42 个唯一路径逐一比对 git show 提交原件、磁盘和清单 SHA-256，构建前后均一致。构建只取 content/01B，正文、29 个下载原件、增强配置和工作台 JS/CSS 共 33 件。另两份研究实验记录和七份 labs 原件只核摘要。前后在课程根执行 `git status --porcelain --untracked-files=all -- . ':!docs/acceptance/01B'` 均为空，正式路径无变更。
- Learning Toolkit 临时检出 `ef1cd1b9b98465d050451ad2f1ec91ba2d6fdd9e3e3961125fd7b404382e4fb3`，完整 Git tree `828bc2866dc23dab6c781c8a09fe5d1e0958cb0001343016f255afb113250b00`，git status 前后干净。仅使用公开入口，按作者规范 1.0，以工具提交固定内含的 LDS 0.3.0。未调用旧版构建链或读取内部实现、测试夹具。
- SHA-256 如下，依次固定公开用法、作者规范、包和依赖锁。

```text
9bdc7d46248e4e393d9dc1483ef0bcb38106c6b0f10dafb41b7b4f21309cf490  README.md
7ee0b18ff44751eaed32ad922f3a17415518b1590e939f92708bb4f2cbb125f5  docs/authoring.md
9cc9fe981ae03e5a3b04bb214e1db93ec3e6d26f947214f99f5b808702c89540  package.json
237eca5f27d551ffc4fcbbfc8b508cee9516b26ad3b84158ca6e91463534602e  package-lock.json
```

Debian 13，Node 24.22.3，npm 11.19.1，Python 3.12.14。安装 300 包，TypeScript 5.9.3 编译，CLI 0.0.0-dev，Shiki 4.8.2，Mermaid CLI 12.2.0，Puppeteer 25.19.0，Playwright 1.66.1。复用已安装的 Chromium headless shell 1260，Chrome for Testing 161.0.8219.4，SHA-256 `f97d08df3502f909fdcaec1d608ae12b3e0e9b461aa9414e6335a43aa1c764ad`。fc-match 命中 Noto Sans CJK SC Regular，NotoSansCJK-Regular.ttc 摘要 `b76b0433203017ca80401b2ee0dd69350349871c4b19d504c34dbdd80541690a`。

## 复跑

在工具临时检出根启动 Bash。COURSE 指向冻结课程绝对路径，PLAYWRIGHT_BROWSERS_PATH 指向独立浏览器库。空库按公开 docs/architecture.md 浏览器与图示一节先准备 chromium 与字体。构建沿用默认资源根。以下重现同一参数与比较方法，输出位置用新临时目录替代。

```bash
set -euo pipefail
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node dist/cli.js --version
fc-match 'Noto Sans CJK SC'
export PLAYWRIGHT_BROWSERS_PATH
export PUPPETEER_EXECUTABLE_PATH="$(find "${PLAYWRIGHT_BROWSERS_PATH:?}" -name chrome-headless-shell -type f -print -quit)"
"$PUPPETEER_EXECUTABLE_PATH" --version
input=${COURSE:?}/content/01B
r=$(mktemp -d)
mkdir "$r/1" "$r/2"
for cfg in plain enhanced; do
  opt=()
  if [[ $cfg == enhanced ]]; then opt=(--render "$input/render.json"); fi
  for mode in single directory; do
    dest="$cfg-$mode"
    if [[ $mode == single ]]; then dest="$dest.html"; fi
    cli=("$input/content.md" --mode "$mode" "${opt[@]}" --json)
    node dist/cli.js check "${cli[@]}"
    for run in 1 2; do
      node dist/cli.js build "${cli[@]}" -o "$r/$run/$dest"
      (cd "$r/$run"; find "$dest" -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum) > "$r/$dest.$run.sha"
    done
    diff "$r/$dest.1.sha" "$r/$dest.2.sha"
    sha256sum "$r/$dest.1.sha"
  done
done
mv "$r/1" "$r/移动后 阅读"
diff -r "$r/移动后 阅读" "$r/2"
```

| 入口 | 组总字节 | 入口 SHA-256 |
|---|---:|---|
| plain-single.html | 406976 | `4b77e790c13e20321f5b3b41ccc0c8333f0df73f0b2d6f91a93fcace2259568e` |
| plain-directory/index.html | 500322 | `f0e0f5509adae5234cc6310e87a0b694f901918353637b72e01b333225f84d27` |
| enhanced-single.html | 1151569 | `c744b8f7f972466f1186497b3f2616d9f5a119584cd1fbdb5529690592b40abc` |
| enhanced-directory/index.html | 1245050 | `f4991649db04572f4bc7e334c691150afe969c5716e63725bfd51e1cc929ee15` |

按上面命令生成的目录清单摘要包含目录名前缀。普通 37 件 `9c141ce56c7fbf8e2aa7c0bc9cd270b19b4973578a5df3eb6a0077446ac408c9`，增强 38 件 `0765b820209142f8936ea526cf2daf19b597451f9e1019f4cbe3d555cc519e89`。

## 静态验收范围

- C01–C02 用 Python HTMLParser 解析四份移动后的入口。每份 H1/H2/H3 分别 1/10/19，ID 唯一，34 个片段 URL 解码后均能定位，覆盖所有二三级标题。4 张表、2 个图示、8 段正文代码均保留。
- C03–C04 普通版仅目录 details，增强版增加 3 个章节折叠、20 个源码预览，均默认收起，另有 1 个工作台占位。逐个解码 data URI 或在目录内解析本地资源，2 个图像均含 SVG。每份 29 个原名下载各出现一次，逐字节等于同名候选文件。所有 src 与 link 资源均可本地读取。上游参考超链接需要联网查阅。
- C05 在仓外临时目录用独立样例执行 `node dist/cli.js build 输入 -o 目标 --json`。标题后第三行引缺图 missing.png，退出 1、MISSING_RESOURCE。纯标题文件附加 `--render`，配置 `{"collapse":[{"section":["不存在"]}]}`，退出 1、MISSING_TARGET。两次旧 HTML 保留 old。令输出与输入同路径，或加 `--mode directory` 指向含 old 文件的非产物目录，均退出 2、OUTPUT_ERROR，原标题与 old 内容保留。
- C06 摘要、重复字节比较及保护路径见上。静态结论不涵盖数据库实机复现、外链可达性和浏览器交互。

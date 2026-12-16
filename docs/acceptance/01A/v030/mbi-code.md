# MBI 独立代码审查

基线 7c964b6，首轮升级 3a45d19。范围为 Markdown 离线预览及回归，未修改仓库、课程、生产规则或历史记录。

## 发现

**需修复**　LDS styles/layout.css:37,55–56 会在 runtime/page-shell.js 的断点回调接管焦点前隐藏旧目录。3a45d19 的 scripts/test-markdown.mjs C07 离线复跑超时。Chromium 1234、夹具、1280×900，等待 100ms、聚焦首个目录链接、等待 100ms，确认 activeElement 是 A，切 320×900 再等 100ms，8 次有 4 次 activeElement 落到 BODY。仅等待桌面目录展开不足以排除此问题。浏览器内临时将持焦期间的 .lds-toc:focus-within 和 .lds-compact-nav:focus 保持 display:block，让现有 Shell 完成焦点转移，10 次往返均为 SUMMARY 和 SELECT。

## 已核实

- vendor/lds 锁与 LDS 正式锁逐字节一致，ZIP SHA-256 为 e7e5f5b5c726ea00693cc284d4ffe4f92e5750adf648fa392e10f98342e9aa11，verify-vendor.mjs 通过。scripts/course_domain.py:18 与 docs/markdown-render-contract.md 的替代校验命令同步更新，历史生产规则保留。
- 对照 DESIGN §5、§7、§8、docs/integration.md 与 showcase/infrastructure.html。build-markdown.mjs:31–52 仅适配共享 Shell 的两处目标查找及 ID 映射，匹配失败会阻断。markdown-fragments.js 处理展开和历史焦点，无第二份目录控制器。首课 320×850，直接访问 #自由诊断，紧凑目录跳到 #谁在等谁，浏览器后退再前进，父章节均正确，目标相对 67px 滚动偏移误差小于 0.35px。
- markdown.mjs:182–238 保留作者锚点、讲义与答案折叠、子标题归属。markdown-domain.mjs:288–299 两幅图有编号、资源描述 H3、短图注、可展开文字和附件路径及来源 ID，宽图保留等价文字。课程原件无变动。
- markdown-domain.mjs:227–280、markdown-workbench.js:60–117 依有向边绘制，L1 标签、空值、解释、诊断、静态轨迹和独立预测保留。只调用一次共享控制器，场景变化通过 replaceSteps 复位，不对预测擅自打分。旧版首课重建字节与 00b1b8e21d0b8ba911bdd2da69c32839e1a638d029808ae43d240c5504589fac 一致。在 320、390、1280×900 遍历五场景，逐步前进并在每个中间步播放和暂停，同场景下一步按钮文档纵坐标变化均为 0px。场景间按实际内容重算高度。
- scripts/smoke-markdown.mjs:110–121,223–252,309–355 检查单一当前项、紧凑导航、焦点、工作台宽度、矩阵、预测及复位。scripts/test-markdown.mjs 的浏览器 C07 需显式提供 MBI_PLAYWRIGHT_MODULE 和 MBI_BROWSER_EXECUTABLE。未替代独立视觉审查或生产验收。

## 6bd365a 独立复核，结论通过

在独立工作树 /workspace/mbi 复核 6bd365adfb0d0b64e52ade41de008014ae5fec1ae9c19ee6a57d4a785e51fbe4。相对 3a45d19 仅 build-markdown.mjs:80–82 增加焦点期间的显示规则，未放宽测试，未引入目录控制器。上文焦点丢失阻断已解决。

- 在设置 mbi 测试环境后执行 node --test scripts/test-markdown.mjs，39 项通过，0 失败、0 跳过，含离线 Chromium C07。git diff 7c964b6 --check 通过。
- 分别从首课和 Markdown 夹具内存重建，离线 Chromium 1234 加载。每页从 320×900 紧凑目录持焦开始，切至 1280×900 检查 SUMMARY，聚焦首条桌面链接后切回 320×900 检查 SELECT。每次切换后同时断言目录开合及仅一种目录可见。每页 15 次往返，合计 60/60 次转移正确。
- 首课 SHA-256 为 192c81357f1d5bfa7e2305b7434557476b2cdd3305cb1d4258ca0887ea0feb6c，夹具为 8c4f07fe4427f5456bbe896045398e6cac574cf4a2555280d96571bd35e3a770。未发现其他阻断项。

## 75e980d 色板独立复核，结论通过

75e980d849c4c70374a0ff075f9a638a5889538f9b2f2a1c2a3ff58c8c9eac9d 仅改 scripts/verify-design-tokens.cjs。对比 6bd365a，未发现降低校验的改动。

- 第 8–47 行保留 V2 规范的 25 个固定色、重复值名检查。第 93 行起按传入色板计算，V2 保留全部 159 组对比度、六个 chart 色及 control-border，阈值仍为正文 4.5、控件 3。末尾 15 组受限组合仍使用 V2 取值并要求低于相应阈值，不能作为可用配色。
- 第 49–77 行从固定 ZIP 提取 LDS 色板，锁定 0.3.0。保留 21 色，对 text-heading、text-primary、text-secondary、border-default 四项按正式包精确更新，追加 12 个角色，共 37 个固定值。新增 157 组 LDS 对比度检查，使用其实际 border-control 名称，覆盖阅读、目录、焦点、状态等。LDS ZIP 无 chart-1 至 chart-6，这些检查仍在 V2 全部执行。157 与 159 为两组独立检查。
- 独立运行 node scripts/verify-design-tokens.cjs 全部通过。通过内存隔离逐项替换为白色，V2 的 text-heading、chart-6、control-border 和 LDS 的 text-heading、toc-marker、state-error-text、border-control 共七项均按预期断言失败，仓库无写入。此项只评估声明色值，实际 DOM 与焦点几何仍由浏览器检查。

## f0d2a22 两栏选择框与 C07 加固独立复核，结论通过

- f0d2a226117127a91e116c5ff49df2368f354c301a3bcdae89dc2982f9a0e1db 仅将原预测问题置于表单上方，保留转义，两个原生选择框分别关联“场景”和“预测结果”标签。markdown-domain.mjs:259–265、markdown-workbench.js:90–92 在显示面板前将原问题、当前选项说明同时关联到预测框。未引入新控制器或调整回放逻辑。
- 离线 Chromium 1234 中，首课与合成夹具在 320、360px 单列同左缘，在 361、390、696、1280px 两列顶边偏差 0px。12 组均等宽、高 44px、页面无横溢，标签及预测框的两处 aria-describedby 引用正确，问题逐字匹配各自源 JSON。首课内存构建 SHA-256 为 4d9b9b8cb7d4b4f67ca78bf3f952231ab60b69282bef2bfecff39670ec60a9b8。
- 独立比对拟采用的 mbi-test-diagnostic.mjs（SHA-256 fc41d875130436449b1d0d33d0df86a18c1cb317970044508cfaeab863eee466）与 f0d2a22 的 scripts/test-markdown.mjs。仅增加断点后等待实际开合、可见性与首链接真实持焦断言，保留双向焦点转移、子标题定位和回放快照断言。通过标准输入执行候选测试，仅在内存修正其相对导入和 import.meta.url 的脚本位置，39 项通过、无跳过，含 C07。未修改仓库。

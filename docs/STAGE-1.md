# 阶段 1 交接记录

本阶段实现桌面骨架和交互演示，不构成正式素材库或完整 P0。实施位置为 /Users/am/Developer/bew，本地 main 分支，无远程地址、提交或推送。进入阶段 2 需要单独验收及授权。

## 环境与资料核验

| 项目 | 证据 / 状态 |
| --- | --- |
| 系统 | macOS 27.2 (26B123)，Darwin 27.2.0，arm64；Apple M3，16 GiB |
| 目录 / Git | /Users/am/Developer/bew；由空目录获准初始化 main；现有文件均为本阶段新增，未发现前存用户修改 |
| 工具 | Node 22.23.1，pnpm 11.12.0，npm 10.9.8；确切依赖在 package.json / pnpm-lock.yaml |
| Mac 条件 | 当前 Mac 可做真实 Electron GUI；Command Line Tools 已选中，未核实完整 Xcode；签名/公证/安装包未做 |
| 规则 | 已读取并采用 Prompt v1.3 A；L1、手写模块 L2、文件 L3 已建立；未批量改依赖或原型 |
| PRD / 技术 | 离线 r0.3 / v0.3 的 MD 与 TSX 可读，D-01—06 从 TSX 核对；在线 Canvas 403，是否更新未知 |
| 原型 | v2.2 slim 可读，内部摘要核验；v2.1 缺失，用户同意暂缓；不以旧 v2 替代 |
| 资料位置 | 实施中 Downloads 被其他操作归档；已重定位并核对两个 ZIP 摘要不变，见 SOURCES.md |

## 决策与最小演示契约

| 状态 | 决策 |
| --- | --- |
| 已确认 | 本工作区、阶段 1、Electron + React + TS、shadcn base-nova + Base UI 1.9.0 + Tailwind v4 |
| 已确认 | 三同级模块、窄导航、双栏独立会话、共享内容；按板/库域历史；inbox 为 Asset 标记 |
| 演示契约 | DemoAsset 独立 id，图片资源、尺寸、用途集合、标签/文件夹、inbox、来源和未知权利；BoardItem 独立 id 与 assetId 引用、几何；便签/文字使用自身内容 |
| 会话格式 v1 | 主进程固定位置；theme/split/ratio/activePane；每栏 current/recent 保存模块、资源、视图、搜索、过滤、选择、滚动与相机；不包含素材/板内容 |
| 待验收 | 按最新用户指令的 Vercel 风格浅/深色及交互；v2.1 交互对照待补。首次单栏板列表按 PRD 建议，未照抄原型固定左库右板启动 |
| 建议未冻结 | SQLite + 普通目录托管复制；原件不动；生产 Asset / BoardItem / 用途/文件夹/回收 schema |
| 后续 gate | 生产存储、备份/迁移、白板引擎商用许可及体验、系统集成矩阵、签名发布 |

Mac 优先是方向，不等于正式环境矩阵已冻结。最低 macOS、Intel、目标设计软件、真实库规模按原生依赖/系统集成/性能阶段登记，不阻塞阶段 1。

## 实现和边界

main / preload / renderer 分离；preload 仅有 health/readWorkspace/saveWorkspace 三个固定方法。健康检查经真实 IPC，报告当前渲染进程的操作系统沙箱指标。IPC 校验发送者、主 frame、来源和运行时 schema。生产资源从枚举普通文件的 workbench://app 协议读取，拒绝未知资源与符号链接；CSP、导航、权限、下载、新窗口和 webview 均设限制。没有通过放宽安全开关使页面运行。

工作空间设置采用受限 JSON、成功读取后才能写、单写队列、临时文件同步与 rename；错误不报已保存，损坏/高版本文件保留。它不是生产素材事务/恢复协议。生产方向仍为：元数据与受管文件一致时点备份，附版本、摘要与引用清单；迁移前备份、失败不覆盖，恢复到新库后校验。上述方向未实现、未冻结。

内容引用和 pane 会话分开。同 asset 同板重复加入创建不同实例；板网格按 asset 去重并列实例数。改用途或加入板不清 inbox；显式完成整理只改同一记录。内容历史按 boardId / library 隔离，导航/选择/相机不入历史。一拖提交一个命令；便签以草稿完成/取消。

手写有限画布只用来验证这些状态和键盘边界，没有引入生产白板引擎。形状、连线、分区、生产文件导入/回收、备份、迁库、系统外拖、AI 和云服务均范围外；未接入按钮隐藏或禁用并解释。

## 视觉与交互对照

| 对照点 | 本阶段 | 验收边界 |
| --- | --- | --- |
| Vercel 风格中性色 | 中性白 / 近黑、细边框、4px 留白基准；13px 系统字体，图片为色彩主角 | 最新用户指令覆盖暖纸白候选；待视觉验收 |
| 基础控件 | 官方 shadcn base-nova 源码起点按需入库，Base UI 原语；统一 token 和 Design System 展示页 | 注册表 hash 与实际许可见 THIRD-PARTY.md |
| 三模块与双栏 | 同级导航、子项就地下展；任意模块可进入左右栏 | v2.1 原件待补，不声称完整保真 |
| 合并恢复 | 保留休眠栏上下文，不照抄原型固定重置 | 遵守 PRD / A 的独立会话契约 |
| 默认启动 | 单栏板列表，可显式打开演示板 | 与原型固定双栏差异已记录 |
| 深色 | 可切换近黑 token，共用组件 | 与浅色共用组件和新 token；不声称 v2.1 保真 |
| 工具与辅助层 | 随当前视图/窗格；按需属性/搜索/插入/预览 | 生产白板、AI 和系统外拖尚未接入 |

## 本轮组件与视觉迁移

2026-11-18 按用户明确指令替换交互依赖；不改 PRD/技术原文、演示模型、会话格式或 Electron 安全边界。components.json 切到 base-nova，移除 Radix；Base UI 的 render 组合、Menu onClick、Tabs active 属性与 Dialog 焦点/关闭接口同步迁移。页签显式 activateOnFocus，保留方向键切换视图；非模态浮窗 disablePointerDismissal，保留背景双栏操作；嵌套菜单优先消费 Escape。

颜色集中在 tokens.css；基础皮肤集中在 components.css 的 components 层，业务 workspace.css 只负责组合，避免变体选择器覆盖卡片/画布专用布局。中性色和 4px 基准属于本产品规范，不声称完整复制 Vercel Geist 设计系统。控件高度 24/28/32/36px，圆角 6/8/12px，粗指针命中区至少 44px，系统减少动效设置有效。

## 设计系统文档浏览器

2026-11-18 按用户要求实际查看 Kumo 首页与 Button 文档，采用分类目录、搜索、交互网格、组件详情、预览/代码切换、API 和右侧章节导航的展示结构。保留 Base UI + shadcn base-nova + 产品 Vercel 风格 token；未安装 Kumo 或复制其源码、品牌资产。

当前实际接入 8 个基础组件（Button / Input / Textarea / Badge / Tabs / Dropdown Menu / Dialog / Tooltip），4 项基础规范（颜色 / 排版 / 间距形态 / 可访问性）及 3 个组合模式（工具栏 / 搜索筛选 / 空状态）。变体、默认值、用法和明确标注的反例来自实际组件契约；新组件按产品需要再扩展，不把目录展示当作已完成完整组件库。

颜色页读取真实浅/深 CSS 变量；代码复制只有浏览器确认成功后才显示成功，拒绝时选中代码并提示 ⌘C。嵌套示例对话框/菜单先消费 Escape，关闭后返回发起点。780px 窗口保留目录与可滚动正文；示例状态只在本页，切换主题复用正常工作空间设置。数据模型、持久化格式、IPC 与阶段边界不变。

可维护规范见 design-system/README.md；运行时详细 API 和示例由 components/design-system 的 catalog、examples、foundations、documentation 管理。

## 本机网页预览

用户要求在网页查看，新增 `pnpm dev:web`，地址 http://127.0.0.1:5174/ 。独立 vite.browser.config.ts 复用 renderer 和 UI，支持热更新，不启动 Electron。只有显式网页开发开关与 DEV=true 才进入；正常桌面缺 preload 的失败策略不变。App / 控制器允许 health=null，强制临时内存状态；工作区与设置明确说明网页预览，不伪造桌面连接或写入设置。浏览器刷新重置，且不使用 localStorage/sessionStorage。旧桌面窗口保留，未关闭其临时编辑。

2026-11-18T11:01:55Z 用本机 Chrome 157.0.8103.79 的独立无头上下文实测：无 DesktopAPI 启动、状态标识、设置不误报桌面连接、全部演示图片加载、双栏、设计系统搜索/代码/主题、刷新重置与浏览器存储为空、无未捕获页面异常，均通过。原始摘要与截图见 evidence/browser-preview.json / browser-preview.png。首次图片断言过早，改为等待真实解码完成后核验通过；不是修复图片资源或伪造已加载。此验证不替代原生 Mac IPC、文件、沙箱或 IME 验收。

## 验证结果

2026-11-20 在上述 M3 Mac 上完成单行顶部布局后的最终检查。Playwright 开始于 2026-11-20T10:33:51.316Z，14 项通过、0 跳过、0 失败、0 flaky，用时 26.2 秒；原始结果在 evidence/desktop-results.json。本轮未改共享领域/存储逻辑，保留此前 Vitest 18 / 18 通过记录，未重复执行。测试时长不作为性能指标。

| 检查 | 结果 / 限度 |
| --- | --- |
| pnpm typecheck / pnpm build | 通过；main / sandbox preload / renderer 实际构建完成 |
| pnpm test | 18 / 18 通过：会话独立/休眠、资源历史、重复实例/搜索、schema、安全 URL/CSP、真实临时文件的损坏/高版本/符号链接/写失败/串行与重锁保护，以及 #标签 精确搜索 |
| pnpm test:desktop 对应构建 + Playwright | 最终 14 / 14 通过；真实 Electron 45.3.4 / Chromium 156.0.8078.100 / Node 24.22.3，darwin arm64 |
| 真 IPC / 沙箱 | 健康检查往返成功；app.getAppMetrics 读取当前 renderer 的 OS sandboxed=true；页面无 require / process，只暴露三个固定业务 API |
| IPC 拒绝 | 真实 preload 发无效保存载荷被拒；主进程测试驱动调用真实已注册 handler 核查异窗口/非主 frame 拒绝；没有增加产品测试后门。不是所有攻击向量渗透测试 |
| 资源与导航 | 未知/越界请求被拒，弹窗未创建；纯策略覆盖编码路径、凭据和未知协议。全部种子图像正常加载 |
| 双栏与焦点 | 筛选/视图/缩放独立，合并恢复；导航 DragEvent/DataTransfer 实际路由到另一栏；1024 工具与缩放分层，780 自动合并；分隔线 Escape 取消 |
| Base UI 回归 | 方向键切换页签；菜单键盘选取和焦点返回；禁用项可被读出但不能执行；嵌套菜单先消费 Escape；模态 Tab 焦点不逸出；关闭回发起控件；图标提示显示。预览一次 Escape 返回，不被提示吞键 |
| 设计系统文档 | 分类/中文英文搜索/无结果、真实示例、预览与代码、API 与章节导航、实际 token、双主题、780px 无横向溢出；嵌套 Dialog 优先关闭与焦点返回；模拟剪贴板拒绝后选中代码，未读写系统剪贴板 |
| 内容与输入 | 两栏同板共享内容/历史；库整理独立；同素材重复实例与去重网格；用途不清 inbox；便签草稿/取消、Cmd+Z / Shift+Cmd+Z、输入原生撤销优先、预览 N/Delete 不泄漏 |
| IME | 合成 compositionStart/End + isComposing Enter 已覆盖；真实系统中文输入法候选与鼠标手感仍待人工验收，不报告原生 IME 通过 |
| 保存与故障 | 主题/筛选/选择重启恢复；滚动随资源返回；损坏原文保留与临时浏览不写；设置路径改为目录后显示失败，恢复后重试成功。没有模拟真正磁盘满或突然断电 |
| pnpm dev（上一轮启动基线） | 2026-11-18T09:52:43Z 独立临时 profile 上实际 GUI 启动；来源 127.0.0.1:5173，真实 IPC 与 OS 沙箱通过，页面内联脚本数 0；未降低安全开关 |
| 视觉 | 已查看浅色双栏、深色库、设计系统截图；仅当前 Mac 自动化与本轮目视检查，尚待用户审美验收及 v2.1 原件对照 |

证据：[浅色 1024 双栏](evidence/split-light-1024.png)、[深色库](evidence/library-dark.png)、[设计系统总览](evidence/design-system.png)、[组件详情](evidence/design-system-button.png)、[颜色规范](evidence/design-system-colors.png)、[深色总览](evidence/design-system-dark.png)、[窄窗](evidence/design-system-narrow.png)、[上一轮开发启动基线](evidence/dev-startup.png)。这些是 Electron 页面截图，不包含系统原生窗口铬层。此前修复的 ESM 启动与浮窗居中仍通过；本轮对齐 Base UI 页签激活与 Tooltip 语义，修复提示吞 Escape 及菜单刚打开时的关闭顺序。菜单测试等待真实焦点到位；深色截图等待颜色过渡完成，避免误用中间帧。

安装网络曾中断，最终从官方 GitHub release 获取 Electron 45.3.4 darwin-arm64 ZIP，并与实际 npm 包 checksums.json 的 SHA-256 核对一致：f3ac0124c48a6cc3aa9332caca0e913cc478cd3610a378881729ca33452caa72。没有绕过 TLS、关闭沙箱或安装全局工具。

## 人工验收路径

1. 在工作目录执行 pnpm dev；确认真实桌面窗口，打开设置检查运行环境与沙箱状态。
2. 依次浏览工作台/库/待整理；打开板与双栏，分别切视图/筛选/选择/滚动/相机，合并再展开核对保留。
3. 模块或视图拖到内容左右边缘；拖动分隔线并按 Escape；缩到 1024 和更窄，核对工具/缩放/中文不重叠。
4. 同板打开两栏，添加/移动/删除引用并撤销；换另一板或整理素材，确认历史隔离、inbox 不随用途变化。
5. 用真实中文输入法编辑便签/搜索/名称，测试候选确认、Enter、Shift+Enter、Escape、Cmd+Z；预览中按 N/T/Delete 不应编辑底板。
6. 导航底部打开设计系统；搜索“按钮”，打开 Button 详情，切换预览/代码、检查变体/API；在 Colors 对照双主题真实值，切换深色。操作菜单/嵌套弹窗后按 Escape 核对逐层返回。缩窄窗口核对目录与正文；v2.1 补齐后再做交互对照。
7. 重启确认会话恢复与演示内容重置的边界；不使用真实素材作为本阶段持久化测试。

## 停止点

本阶段交付后等待用户验收；无阶段 2、远程仓库、推送、发布授权。生产 schema 与 SQLite/托管目录建议仍需确认。原生 IME、v2.1 对照、正式 OS/芯片/软件矩阵、真实库性能、照片权利和发行许可另有 gate；任何自动化结果不替代这些验收。

## GEB 实查与恢复判断

本次从空工程创建全部业务文件，实查范围为本阶段 src/、tests/、构建配置和 docs/；L1 根地图、main / preload / shared / renderer 及其 components/ui/hooks/lib/styles 等实际模块 L2 已同步，手写 TS/TSX/CSS/HTML 的 INPUT/OUTPUT/POS/PROTOCOL 头部已检查。设计系统轮定点核验框架、新增 design-system 模块、Dialog/Overlays、token/样式入口与桌面测试的 L3；本次网页入口另核验 App、useWorkbench、Workspace、Overlays 与 vite.browser.config.ts 的 L3；同步 design-system / ui / components / styles / renderer / tests / docs / evidence 的 L2 和根 L1，新增设计规范文档已登记。JSON / 锁文件以所在 L2 / L1 记录等价契约；JPEG、安装依赖、构建产物与机器测试报告不植入源码头部。未触及用户原型或原文。架构导航见 ../CLAUDE.md；没有未登记的工程文档缺口。

最终检查未发现需回滚的阻塞故障。当前仓库只有本阶段新增且未提交的文件，没有可用 Git 提交基线；不要用 reset --hard 或清目录来“回滚”。如决定弃用阶段 1，先停止本工程启动的应用/开发进程，保留整个工作目录和工作空间设置副本后再决定处理范围。设置读取损坏时先用临时浏览保留原文；人工替换旧设置前须备份并确认版本，不能覆盖高版本文件。没有真实素材/数据库迁移可撤销，也没有移动过用户原件。

下一阶段准入：工程可运行与自动化检查通过；阶段 1 用户验收尚未发生。阶段 2 暂停，仍需正式确认存储、核心数据契约与恢复协议并另行授权。真实输入法与 v2.1 对照继续登记待验，不借当前通过结果宣布替代 Eagle 或商用发布就绪。


## 导航调整 — 2026-11-20

按用户结构图，把可点击主模块行改为顶部「全部、待整理」独立入口，文件夹、工作台、标签为可折叠分组。默认文件夹内包含普通文件夹与智能集合（参考素材/可用素材/未分类用途），通过图标与弱分隔区分；设置内可单独显示智能文件夹分组，偏好仅本次运行。工作台下有全部画板与具体画板，标题旁加号新建演示画板；标签默认显示 5 项，可查看全部。侧栏宽度 224px，窄窗 192px，中部滚动、底部辅助入口固定。保留 Base UI 与产品 token。

新增 components/navigation.tsx，把 NavSection / NavigationItem 供真实侧栏与设计系统交互示例共用；设计系统现为 8 个基础组件、4 项基础规范、4 个组合模式。源 PRD/技术页/原型、IPC 与会话 schema 未改。智能集合仅复用既有用途筛选，不含生产规则编辑器。#标签 使用现有 query 字符串作精确标签匹配，可继续组合普通关键词。文件夹/集合计数从演示内容计算，不使用种子清单里的静态估计。独立窗格、拖放载荷及按资源历史仍保留。

验收路径：打开网页或最新桌面构建 → 顶部全部/待整理 → 折叠文件夹（正文不跳转）→ 普通文件夹/智能集合核对计数 → 点击标签核对 #精确筛选 → 右栏获得焦点后点导航，确认左栏保持 → 设置切换智能分组 → 缩到 780px 并展开全部标签，确认底部入口仍在 → 设计系统打开 Sidebar Navigation 体验同一组合。

GEB 实查：Sidebar、navigation、Pane、Overlays、useWorkbench、demo 查询、文档 catalog/examples/documentation、workspace/design-system CSS 与受影响测试的 L3；components/hooks/shared/styles/design-system/tests 的 L2；根 L1、设计规则、README、决策与证据索引已同步。保留原有未跟踪工程和用户新增 导航.xmind；不重写源文档，不执行重置。修改可定点调整，无需破坏性恢复。阶段 2 与生产模型仍暂停。

网页实测与截图：navigation-browser.json、navigation-light.png、navigation-dark.png、navigation-narrow.png。Chrome 独立上下文验证分组/实时计数、精确标签、拆分偏好、双主题、窄窗滚动与固定底部、真实导航组合示例、刷新后偏好重置和无页面异常，通过。首次桌面回归发现另一栏提示改变条目可访问名称，已改为装饰性指示，名称保持稳定；设计系统关闭在并发浏览器验证期间出现一次超时，单独复查通过，最终桌面全套结果见下方追加记录。

本轮最终结果：pnpm build（含 typecheck）通过；Vitest 18 / 18；真实 Mac Electron Playwright 11 / 11，通过，0 失败/跳过/flaky，用时 18.1 秒。网页导航检查通过，截图已目视核对。用户视觉验收与原生 IME 仍待进行。


## Arc 方向的拖放分屏反馈 — 2026-11-20

用户要求分屏拖动参考 Arc。本轮以产品现有两栏模型实现连续反馈：导航/视图页签开始拖动时显示资源标题缩略片，进入内容区展示两侧轮廓，靠近一侧吸附高亮半屏；单栏原内容临时让位。只有松手才校验载荷并提交，中心松手、离开或 Escape 不执行导航。已有双栏只替换目标侧。素材图片使用不同 MIME，不触发分屏。无新依赖，不改持久化格式或源 PRD/技术原文。

内容区最小宽度仍为 648px。宽度不足时拖动也有反馈，显示需要宽度和当前宽度；833px 网页面板的 641px 内容区不再静默失效。键盘用户保留右上双栏按钮与窗格菜单；短过渡仅 transform/opacity，并响应 prefers-reduced-motion。预览不宣称 Arc 精确复刻或支持三栏/垂直分屏，官方说明正文本轮未取到，来源限制见 DECISIONS.md。

新增 hooks/useSplitDrop.ts 和 components/SplitDropPreview.tsx，把临时反馈与导航提交分开；Sidebar 的拖放载荷补资源标题与轻量缩略片，navigation 行提示拖动用途。Workspace 接入吸附/取消；设计系统增加 Split View 反馈样例，与产品共用 SplitDropPreview，现有 8 个基础组件/4 项基础规范/5 个组合。样例按钮只切换反馈状态，真实拖动在工作区验证。

GEB：新 hook/组件与受影响 Workspace、Sidebar、navigation、样例/catalog/documentation、CSS 和桌面测试的 L3 已检查；components/hooks/styles/design-system/tests 的 L2、根 L1、运行说明、决策、设计规范、证据地图已同步。未触及用户原件或 导航.xmind。无需破坏性恢复；保留原工程及原运行窗口，后续进入生产存储/白板引擎仍需独立阶段授权。

新增桌面回归使用真实 Playwright mouse down/move/up 与浏览器原生 HTML 拖放事件，验证吸附预览、松手提交、Escape/中心取消、目标侧替换与窄窗提示；原有合成 DragEvent 路由测试继续保留，二者不混称系统外拖。Chrome 也独立验证真实鼠标、视图页签拖放、素材排除、减少动效和窄窗原因。最终结果与证据见本段后续记录。

本轮最终验证：pnpm build（含 typecheck）通过；真实 Mac Electron Playwright 13 / 13，0 失败/跳过/flaky，122.6 秒。Chrome 157.0.8103.79 在 2026-11-20T08:39:19.140Z 的独立真实鼠标验证通过；split-drag-browser.json 记录实际范围。系统减少动效的通用 important 规则曾覆盖局部 transition:none，现已用更具体的减少动效规则完全关闭预览过渡，计算值 0s 已核验。没有报告真实系统外拖或原生 IME 通过。

截图：拖动中 split-drag-web.png / split-drag-preview.png；松手后的双栏 split-drag-result-web.png；窄窗原因 split-drag-narrow-web.png / split-drag-narrow.png，均已目视核对。下一阶段仍暂停，等待本轮交互体验验收。


## 单行顶部布局 — 2026-11-20

用户要求参考两张桌面素材工具截图压缩顶部。把原来的独立全局栏、资源标题、视图、搜索/筛选、数量多层改为一条 56px 顶部：左侧全局双栏/主题/保存状态位于侧栏上方并避开 macOS 交通灯；各窗格左侧为标题/数量，中间视图，右侧搜索/用途筛选/属性/更多。内容区从 y=56px 开始，图片网格保留 16px 顶部留白。保存状态文字仍可被读取，详细含义保留在悬停与设置；网页临时预览提示在侧栏底部可见。

新增 PaneToolbar.tsx，将工具栏与 IME 搜索从 Pane 装配中抽出；PaneToolbarFrame 供设计系统复用。设计系统现为 8 基础组件/4 基础规范/6 组合模式，新增 Collection Toolbar。宽度 <=1000px 的窗格搜索收为图标，点击后浮出输入，不增加布局行、不遮挡页签；<=680px 视图仅显示图标但保留 aria-label、方向键切换和拖放。用途筛选保留可读名称和激活标记。真实导入仍未接入，在更多菜单中说明，不再常驻一行禁用按钮。画布插入、属性、更多动作保留。

输入法组合期间 Escape 不收起，正常 Escape 收起搜索后焦点返回；收起不清查询。左右查询仍独立，原生撤销、会话持久化和 Arc 方向拖放保留。本轮没有改工作空间格式、IPC、安全策略、素材关系或生产范围；未改源 PRD/技术页/原型，也未改用户 导航.xmind。

GEB 实查：Pane/PaneToolbar/Workspace/Sidebar、受影响样例/catalog/documentation 与 CSS/桌面测试的 L3；components/styles/design-system/tests 的 L2；根 L1、README、决策、设计规则与证据索引同步。原工程仍未提交，保留所有文件；无需破坏性恢复。下一阶段仍待单独授权。

验证时发现展开搜索遮挡视图页签，已改成图标下方的临时浮层；回归测试也按“先展开再输入/读取”的真实流程更新。双栏筛选/休眠、真实鼠标拖放及新增工具栏专项已通过；完整结果以本段后续记录为准。

单行布局最终验证：pnpm build（含 typecheck）通过；真实 Mac Electron Playwright 14 / 14，0 失败/跳过/flaky，26.2 秒。Chrome 157.0.8103.79 于 2026-11-20T10:33:10.629Z 验证顶部 y=0、高 56px、内容从 y=56 开始，以及宽/窄/双栏无控件重叠/横向溢出；独立查询、用途激活标记、搜索焦点返回/合成 IME 与真实共用文档示例通过，未捕获页面异常为零。原始摘要 toolbar-browser.json；网页截图 toolbar-web-light/dark/split/narrow.png，Electron 截图 toolbar-single-row.png / toolbar-split-1024.png，均目视核对。真实系统输入法、原型 v2.1 对照及用户审美验收仍待完成。

## 2026-11-23 浏览、选择与设置

默认规则改为单击主体预览、角标或 ⌘ / Ctrl / Shift 进入多选；选中后主体点击追加/取消，Shift 支持从最近单项锚点扩展和收缩，集合空白、Escape 或取消按钮退出。图片与角标为独立按钮，角标常显、44px 点击区域，可键盘操作。网格/列表一致，双栏选择独立；白板单击仍选择和拖动对象。

设置 →「浏览与选择」支持主体单击（放大/选择）、多选后单击（加减/继续预览）、角标显示、⌘ / Ctrl 多选、Shift 连选、空白取消，以及恢复默认。桌面随工作空间保存；网页仅当前页面。workspace-v1.json 新增可缺省的 interaction 偏好，旧 v1 读取补齐默认值，严格校验非法值和未知字段。选择模式保留双击预览。

选中时出现批量标签、移到文件夹、加入画板、完成整理和属性/取消。标签与文件夹修改进入库历史；移动仅改演示文件夹归属，保留 inbox 与素材身份；画板继续创建独立引用并按板撤销。没有新增独立合集模型或生产素材持久化。

本轮验证：pnpm build（含 typecheck）通过，pnpm test 19 / 19。首轮完整桌面套件 14 / 17；修正 macOS Control-click 的测试方式（真实系统手势为上下文菜单，Ctrl 分支用合成 click）、被新引用遮挡的旧实例测试落点，以及窄窗 resize 后未等待布局的问题。重新构建后，3 项新增交互测试与窄窗拖放专项 4 / 4 通过（13.5 秒），覆盖了本轮全部 17 个桌面用例。⌘ / Shift 与鼠标仍为真实输入，角标 Space 和选择模式双击预览也已回归。新增偏好重启保留、恢复默认、双栏隔离、批量标签/移动的库撤销、板引用独立撤销通过；合成输入不等于跨平台或真实中文输入法验收。

目视核对 test-results/ 下 interaction-settings-dark.png 与 asset-selection-split.png：设置区可读、角标独立、窄栏批量按钮无横向溢出。截图在忽略的测试输出内；未改变个人工作空间设置或素材文件。

## 2026-11-23 全局属性栏

Inspector 从 Pane.tsx 拆出，由 Workspace.tsx 在整个工作区右侧唯一挂载，显示 activePane 来源与单项图片。窗格切换复用同一侧栏节点；面板操作保持原内容焦点，属性入口只打开，关闭按钮返回当前窗格。无选中和多选显示明确提示，不再用多选中的第一张作为编辑目标。

宽窗停靠 280px 并给内容保留独立列；1200px 及以下覆盖工作区右侧，保留双栏。名称草稿按素材 ID 绑定，失焦、切换目标或关闭时提交到原图；空名称不覆盖，Escape 取消，未编辑内容不额外写入历史。名称/用途沿用库历史，其他窗格、画板引用和会话格式保持各自职责。

验证：pnpm build（含 typecheck）通过。完整 Electron 套件首轮 18 / 19；新增两项全局属性回归均通过，覆盖唯一节点、固定位置、鼠标/键盘焦点跟随、草稿原图归属、关闭保存/Escape 取消/库撤销、用途归属、空选/多选、窄窗双栏与合并。原图库键盘用例有一处在预览关闭后的焦点恢复前立即发送 Space，补上等待预期焦点后单项复测通过（1 / 1，3.1 秒）；本轮 19 个桌面用例均完成验证。截图 global-inspector-split.png / global-inspector-narrow.png 位于忽略的 test-results/，已目视核对。未使用个人设置或真实素材。

## 2026-11-23 单击预览与悬停角标更正

按最新反馈，已有选中项不再改变图片主体的单击语义。默认始终预览，选中/取消通过角标或启用的修饰键完成；显式 singleClick=select 设置仍保留。设置移除「已有选中时，单击图片」，schema 读取旧 selectionClick 枚举后从结果删除，避免旧工作空间继续触发隐式模式。

网格和列表的未选角标在鼠标悬停或键盘可见焦点时显示，已选标记持续显示，触屏常显；隐藏时不接收指针事件，保留 44px 点击区域。进入选择不会让其他未选角标全部出现。

验证：pnpm build（含 typecheck）、pnpm test 19 / 19，以及后续类型检查通过。使用 Chrome headless 在后台验证网格/列表悬停、未选隐藏和已选保留、已有选择时预览不改选区、⌘/Shift 连选、键盘 Space、显式单击设置和触屏选择/预览；未捕获页面错误。测试脚本 test-results/hover-selection-check.mjs 与目视截图 hover-selection-grid.png 位于忽略的测试输出。已同步桌面回归脚本的新预期，本轮未启动 Electron 桌面测试窗口。

## 2026-11-23 三入口与独立详情

图片主体预览、左上角勾选、右下角详情分别负责浏览、批量选择、当前查看。网格与列表都有独立详情入口，悬停/键盘聚焦显示、当前查看保留激活标记，触屏常显。详情命令不修改 selected；批量栏移除「查看所选属性」，仍保留标签、移动、加入画板、完成整理和取消。

renderer 控制器为每个窗格维护本次 inspected ID，公共属性栏随焦点读取；勾选、取消全部选择不改变查看目标，无目标时显示入口提示。目标被当前过滤/资源范围排除时清空。白板沿用单个图片对象的查看语义。素材身份、IPC、工作空间格式与持久化范围不变。

AssetPreview 负责大图与详情开关，预览和工作区只挂载一个 Inspector。翻图保存原图草稿并更新资料；输入光标键和 Escape 优先交给表单，批量勾选保持。关闭预览后公共属性栏继续显示最后查看目标。宽窗保留原属性栏占位，预览中省去重复缩略图；窄屏支持纵向布局。搜索预览锁定发起窗格，并保留仍在结果中的原勾选。

新增 playwright.browser.config.ts / inspector.browser.ts 和 pnpm test:web，使用本机已安装 Chrome 的 headless 模式。验证：pnpm build（含 typecheck）通过，pnpm test 19 / 19，pnpm test:web 6 / 6（10.7 秒）。覆盖勾选/详情独立、轻量角标、列表、草稿原图归属、双栏记忆与单节点、预览翻图/输入焦点/关闭后目标、搜索发起侧、键盘、触屏和窄窗；没有页面异常。测试输出 test-results/browser/ 的 details-list.png、details-split.png、details-preview.png 已检查，预览截图已目视核对。桌面脚本同步新入口与提示，本轮未启动 Electron 测试窗口。


## 侧边导航完全收起 — 2026-11-23

用户要求侧边导航可以完全收起，并使用一个清晰的开关。左上开关现在显示“收起侧边导航/展开侧边导航”：收起时侧栏从布局移除，内容区 x=0 并占满窗口；展开恢复原导航与滚动位置。双栏按钮从全局栏移到当前窗格的单行工具栏，因此两个开关语义分离；拖放分屏不变。网页/桌面均为当前运行状态，未写入 workspace-v1.json。

后续按用户反馈移除顶部常驻的“合并窗格”按钮；已有双栏状态下，合并动作收进“窗格更多操作”菜单，顶部工具栏保持单行且减少干扰。

侧栏分组现在统一使用标题行右侧创建入口；文件夹、工作台、智能文件夹和标签在无条目时保留分组并显示“暂无…”空状态。演示工作台继续保留样例数据，文件夹创建入口只提示真实目录能力尚待后续阶段，不写入伪数据。

新增 Electron 回归：侧栏收起后主内容宽度占满、双栏仍可从窗格工具栏打开、恢复侧栏不关闭已有右栏。Chrome 预览同步验证无页面异常；收起/恢复后 UI 焦点和双栏状态保留。截图见 evidence/sidebar-collapsed.png 与本轮 toolbar 截图。

GEB 实查：Workspace、PaneToolbar、workspace.css、桌面测试 L3；components/styles/tests L2、根 L1、README/决策/证据同步。未改源 PRD/技术页、原型、IPC、会话 schema 或用户文件；无破坏性恢复。

本轮收尾验证：修复窄窗搜索浮层在 Electron 真实鼠标序列下的打开态、非活动窗格“插入”入口的焦点切换竞态，以及预览翻图在焦点暂时离开弹窗时的箭头键兜底；`pnpm build`（含 typecheck）通过，真实 macOS Electron Playwright 20 / 20 通过，网页 Chrome Playwright 6 / 6 通过。网页预览仍由 `http://127.0.0.1:5174/` 提供；未改变 PRD、技术原文、原型、IPC、安全边界或 workspace schema。

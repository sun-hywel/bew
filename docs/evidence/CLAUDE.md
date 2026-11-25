# evidence/
> L2 | 父级: ../CLAUDE.md

- unit-results.json：最终 18 项逻辑/设置/精确标签测试的 Vitest 原始结果。
- desktop-results.json：侧栏收起与单行顶部布局完成后最终 15 项真实 Mac Electron 测试的 Playwright 原始结果。
- sidebar-browser.json：网页侧栏完全收起、内容区占满、恢复与双栏入口分离验证。
- sidebar-collapsed.png：真实 Electron 完全收起侧栏后的满宽内容。
- toolbar-browser.json：本轮 Chrome 单行顶部、宽/窄/双栏无重叠、独立搜索、筛选、IME 和文档示例验证。
- toolbar-web-light.png：本轮网页浅色单行顶部与素材网格。
- toolbar-web-dark.png：本轮网页深色单行顶部。
- toolbar-web-split.png：1024px 双栏顶部与独立筛选。
- toolbar-web-narrow.png：780px 单栏顶部。
- toolbar-single-row.png：真实 Electron 单行顶部与内容起点。
- toolbar-split-1024.png：真实 Electron 1024px 双栏顶部。
- split-drag-browser.json：真实 Chrome 鼠标拖动的左右预览、取消、页签、素材排除、减少动效与窄窗核验。
- split-drag-web.png：网页拖动中的右侧半屏吸附预览。
- split-drag-result-web.png：网页拖放视图页签后的双栏结果。
- split-drag-narrow-web.png：833px 网页窗口下的明确空间提示。
- split-drag-preview.png：真实 Electron 鼠标拖动中的半屏预览。
- split-drag-narrow.png：真实 Electron 窄窗拖放空间提示。
- navigation-browser.json：本轮 Chrome 导航结构、标签、偏好、双主题和窄窗验证摘要。
- navigation-light.png：默认合并文件夹的浅色新导航。
- navigation-dark.png：拆分智能文件夹后的深色新导航。
- navigation-narrow.png：780px 下展开标签后的滚动与固定底部。
- browser-preview.json：真实 Chrome 的网页启动、无 DesktopAPI、示例/分栏/文档、刷新重置与无存储核验摘要。
- browser-preview.png：本机网页中的设计系统页面，明确显示临时网页预览状态。
- dev-startup.json：上一轮 Base UI 迁移后的开发启动、真实 IPC 和 CSP 核验摘要，时间见文件。
- dev-startup.png：上一轮真实开发窗口的 renderer 截图，保留为启动基线。
- split-light-1024.png：1024 宽窗口的双栏与分层工具截图。
- library-dark.png：深色库/选择恢复测试前的 renderer 截图。
- design-system.png：设计系统目录与交互组件总览截图。
- design-system-button.png：Button 详情、预览、变体与章节导航。
- design-system-colors.png：直接读取 token 的浅/深色规范页。
- design-system-dark.png：深色组件总览。
- design-system-narrow.png：780px 窄窗的目录与正文。

本轮桌面测试与组件文档截图为单行顶部布局版本。split-drag-*-web 为 Chrome 截图，其余 split-drag 为真实 Electron 截图；navigation 和 browser-preview 保留此前的网页验证；dev-startup 保留此前的启动基线。Electron 页面截图不包含原生窗口边框和交通灯；这些均不是人工输入法或 v2.1 对照证明。可复现命令和限制见 ../STAGE-1.md。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

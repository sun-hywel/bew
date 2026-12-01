# 素材工作台设计系统

界面层统一采用 **Cloudflare Kumo UI (`@cloudflare/kumo`) + Tailwind CSS v4**。Base UI 负责可访问交互原语，Kumo 提供语义设计变量与双主题（`light-dark()` + `data-mode`），Tailwind 负责布局与响应式栅格。

- [基础规范](foundations.md)：Kumo 语义色、字体层级、4px 间距、焦点与可访问性。
- [组件](components.md)：项目中实际使用的 Kumo 基础组件、变体与选型规则。
- [组合模式](patterns.md)：单行资源工具栏、拖放分屏、分组导航、搜索筛选与空状态。

入口为应用导航底部「设计系统」，支持分类搜索、交互预览、代码片段、API 表格与双主题预览。权威实现以 `@cloudflare/kumo` 与 `src/renderer/src/styles/app.css` 为准；业务组件不得硬编码色值或绕过 Kumo 原语重建已有基础控件。

# design-system/
> L2 | 父级: ../CLAUDE.md

- catalog.ts：从真实组件契约整理的目录、属性、用途与限制，不登记虚构组件。
- examples.tsx：8 个基础组件与 6 个业务组合（含 navigation / PaneToolbarFrame / SplitDropPreview 共用组件）的可操作样例；仅本页本地状态。
- foundations.tsx：实际 token 的双主题、排版、尺度和键盘规范。
- documentation.tsx：预览/代码切换、复制反馈、属性表与详情文档组合。

父级 DesignSystem.tsx 负责文档框架、搜索、导航与主题；样例复用 ui/ 和 controls.tsx，不安装 Kumo 或复制另一套皮肤。所有颜色与基础控件来自产品设计系统。文档中的错误示例是明确标注的反例，不是历史产品代码。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

# src/renderer/src/components/
> L2 | Parent: src/renderer/src/AGENTS.md

## Member list
Workspace.tsx: 桌面主壳与空间装配层，承载标题栏、双栏分隔线、全局属性检查器、后台任务进度卡片与跨栏拖拽反馈
Sidebar.tsx: 稳定左导航，读取预计算库统计呈现快捷入口、文件夹 CRUD、智能文件夹、画板与标签分组
TabBar.tsx: 顶部工作区标签条，支持键盘导航、分栏状态提示、关闭及拖入新开标签
Pane.tsx: 单窗格容器，记忆化计算当前上下文标题与可见结果计数并分发视图
PaneToolbar.tsx: 窗格单行工具栏，集成 Kumo Tabs 视图切换、Toolbar 操作组（搜索、用途与高级筛选开关、导入、属性、Eagle 迁库与更多操作）
AssetView.tsx: 虚拟化素材网格/列表视图与 BoardHome，负责单击预览、角标多选、Finder 拖入导入、⌥ 原生外拖及详情入口
AssetFilterBar.tsx: 展开于内容区顶部的多维高级筛选条，提供比例、尺寸、格式、时间、无标签/未归类与排序控制
TaskProgressCard.tsx: 底部悬浮后台导入/迁库进度卡片，实时展示阶段、进度条、当前文件与取消操作
AssetBatchBar.tsx: 素材多选底部工具栏，承载批量标签、移动文件夹、加入画板、原生拖出、待整理与回收站操作
AssetPreview.tsx: 大图预览主体，复用全局唯一属性检查器并支持左右帧切换
Canvas.tsx: Excalidraw 生产白板画布，支持本地受管图片渲染、跨栏/外部文件拖放与防抖持久化
Inspector.tsx: 全局唯一属性检查器，跟随焦点窗格或大图预览，名称与用途编辑绑定素材 ID 并支持单图原生拖出
Overlays.tsx: 模态预览、工作空间设置（含备份恢复与 Eagle 迁库）、设计系统展示页及可拖动搜索/插入浮窗
InteractionSettings.tsx: 浏览与多选交互偏好设置表单，采用 Kumo Switch 与 Button，支持恢复默认
SplitDropPreview.tsx: Arc 式分屏边缘吸附半屏预览与窄窗拦截提示层
DesignSystem.tsx: 应用内设计系统展示容器，组合 foundations/catalog/examples/documentation 展示 Kumo UI
controls.tsx: 基于 Kumo Button / Tooltip / Empty 的轻量公共组合控件（IconButton、EmptyState）
navigation.tsx: 左侧导航分组折叠容器（NavSection）与单条目按钮（NavigationItem）
design-system/: 应用内 Kumo 设计系统规范与示例模块，见 design-system/AGENTS.md

[PROTOCOL]: Update this header on change, then check AGENTS.md

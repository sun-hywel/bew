# components/
> L2 | 父级: ../CLAUDE.md

成员清单
- controls.tsx：复用 Button / Tooltip 的图标按钮及空状态。
- Workspace.tsx：侧栏完全收起/展开、主题全局控件、布局测量、临时分屏预览、键盘分隔线与唯一右侧属性栏；标明网页预览/保存状态。
- SplitDropPreview.tsx：左右半屏落点、资源标题、松手/取消及窄窗反馈；仅展示不提交状态。
- Sidebar.tsx：全部/待整理独立入口，文件夹/智能集合/画板/标签条目与实时计数；不改变内容焦点归属。
- navigation.tsx：NavSection 折叠分组与 NavigationItem 选中/计数/拖放行，供侧栏与设计系统示例共用。
- Pane.tsx：集合/标签标题与计数、独立内容装配与焦点路由；顶部交给 PaneToolbar，不挂载属性栏。
- Inspector.tsx：工作区/预览间唯一属性栏，读取独立查看目标或当前大图；白板保留对象焦点，草稿绑定素材 ID、编辑进入库历史。
- PaneToolbar.tsx：56px 单行标题/计数/视图/搜索/筛选/双栏/属性，窄窗按需搜索及 IME；Frame 供设计系统共用。
- AssetView.tsx：网格/列表主体预览、左上角多选、右下角独立详情；角标悬停/聚焦显示、激活保留；板引用集合和实例定位。
- AssetBatchBar.tsx：仅选中时显示的标签、文件夹移动、加入画板、完成整理与取消；单图详情移到图片自身，复用库/板历史。
- AssetPreview.tsx：大图、前后导航与详情入口，内嵌同一 Inspector；详情随当前帧变化，勾选保持。
- InteractionSettings.tsx：浏览与选择偏好配置及恢复默认，随桌面工作空间保存；不改变白板手势。
- Canvas.tsx：有限演示画布、单次拖动命令、文字草稿和视角。
- Overlays.tsx：模态预览/当前帧详情/设置/展示页与绑定目标的搜索/插入浮窗；设置区装配持久化浏览选择偏好并区分桌面与网页。
- DesignSystem.tsx：应用内文档框架、分类导航、搜索与全局主题切换。
- design-system/：目录契约、真实交互示例、token 规范、代码与 API 文档，见 design-system/CLAUDE.md。
- ui/：shadcn base-nova 起点的 Base UI 基础控件，见 ui/CLAUDE.md。

交互装配
```text
components/
├─ Overlays.tsx
│  ├─ InteractionSettings.tsx → workspace.interaction
│  └─ AssetPreview.tsx → 当前帧 → 唯一 Inspector.tsx
├─ Workspace.tsx
│  ├─ Pane.tsx → AssetView.tsx / Canvas.tsx → 独立选择与焦点
│  └─ Inspector.tsx → activePane 的独立查看目标 → 库历史
├─ AssetBatchBar.tsx → useWorkbench 的库/板命令
└─ ui/ → 共用 Base UI 控件与产品 token
```

一切界面颜色与基础组件必须来自设计系统；业务组件只组合，不另造平行控件。画布不是已集成的生产白板引擎。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

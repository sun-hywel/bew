# hooks/
> L2 | 父级: ../CLAUDE.md

成员清单
- useWorkbench.tsx：共享演示内容、各窗格独立查看目标/选择锚点、预览帧跟随、显式详情命令、可见所选批量编辑及保存反馈；查看目标与导航分组偏好仅本次运行，网页 health=null。
- useSplitDrop.ts：导航拖放临时状态、左右吸附、中心/离开/取消、窄窗反馈与载荷校验；松手才导航。
- useShortcuts.ts：内容焦点命令路由与集合 Escape 退出选择；输入、IME、顶层浮层和按钮原生 Space 激活优先。

编辑草稿不等于已提交板内容。导航先处理编辑，IME 期间延后导航；只有工作空间设置通过 IPC 保存。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

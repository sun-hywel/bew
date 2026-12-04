# src/renderer/src/hooks/
> L2 | Parent: src/renderer/src/AGENTS.md

## Member list
useWorkbench.tsx: 应用状态总边界（WorkbenchProvider/useWorkbench），协调窗格会话、预计算库统计、任务进度订阅、浮层、检查器、画板编辑与子 Hook
useWorkspaceTabs.ts: 多标签工作区布局快照管理（switchTab/openTab/closeTab）
useLibraryActions.ts: 桌面 SQLite 持久化与网页内存演示双轨的素材/文件夹/拖入/粘贴/外拖/Eagle 迁库/灾备操作集合
useShortcuts.ts: 全局键盘快捷键与剪贴板图片粘贴入库路由，尊重输入法组合态、白板、弹窗与按钮原生语义
useSplitDrop.ts: 导航条目边缘拖放分屏的临时预览、窄窗校验、Escape 取消与松手提交
useVirtualWindow.ts: 网格/列表虚拟窗口计算（gridColumnsForWidth/computeVirtualRange）与 rAF 节流/防抖滚动持久化 Hook

[PROTOCOL]: Update this header on change, then check AGENTS.md

# src/shared/
> L2 | Parent: /AGENTS.md

## Member list
contracts.ts: 三进程唯一边界契约，定义工作空间/素材库/拖入/外拖/迁库 Zod schema、channels 常量、DesktopAPI 与 Result/failure
workspace.ts: 工作空间会话状态唯一转移入口，导出 MIN_PANE_WIDTH/SPLITTER_WIDTH/MIN_SPLIT_WIDTH 及导航/分栏/宽度约束纯函数
demo.ts: 内存演示种子（seedBoards/seedContent）与桌面/网页共用的 visibleAssets 素材筛选查询
commands.ts: 内存命令与按 boardId/library 域隔离的撤销重做归约器（contentReducer）及画板插图函数（insertAssets）

[PROTOCOL]: Update this header on change, then check AGENTS.md

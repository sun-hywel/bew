# tests/
> L2 | Parent: /AGENTS.md

## Member list
security.test.ts: 校验受信任文档、资源键、媒体键路径穿越防护与 CSP 策略
session-store.test.ts: 验证工作空间设置读写、损坏保护、版本拒绝与并发写队列
asset-store.test.ts: 验证素材受管复制导入、去重、标签/文件夹/回收站、备份校验恢复、递归扫描、原生拖出 staging 与 Eagle 迁库
state.test.ts: 验证工作空间导航、分栏宽度约束、撤销历史隔离与可见性筛选纯函数
inspector.browser.ts: 基于 Chrome 后台预览验证独立属性栏、预览切换与多选交互
workbench.desktop.ts: 基于真实 Electron 窗口验证安全沙箱、工作区持久化与双栏交互
library.desktop.ts: 基于真实 Electron 窗口验证本地 SQLite 素材库导入、管理、灾备、Eagle 迁库、原生拖出按钮与剪贴板粘贴闭环

[PROTOCOL]: Update this header on change, then check AGENTS.md

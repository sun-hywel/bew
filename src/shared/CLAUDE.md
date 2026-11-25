# shared/
> L2 | 父级: ../../CLAUDE.md

成员清单
- contracts.ts：Zod 运行时 IPC / 工作空间契约、浏览选择偏好及默认值与最小业务 API 类型；v1 缺省偏好按默认补齐；读取时移除已弃用的 selectionClick 字段。
- workspace.ts：含独立默认浏览偏好的初始会话、纯函数窗格导航、分栏休眠、选择与会话迁移边界。
- demo.ts：固定演示 asset / BoardItem / board 数据与 #标签精确查询，非生产 schema。
- commands.ts：按资源隔离的演示命令历史与新增/取下实例操作。

无文件、Electron 或 DOM 依赖。身份与内容分离；共享演示内容不写进窗格；生产 schema 须另行冻结。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

# main/
> L2 | 父级: ../../CLAUDE.md

成员清单
- index.ts：Electron 生命周期、窗口安全、固定业务 IPC 与资源协议注册。
- security.ts：可信来源、白名单资源路径与拒绝响应的纯策略。
- session-store.ts：固定位置的工作空间设置读取、校验和原子替换；非素材存储。

main 是唯一系统边界。renderer 不能指定路径、SQL、shell 或动态 IPC 操作；任何数据失败均显式返回。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

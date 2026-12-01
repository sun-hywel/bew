# src/main/
> L2 | Parent: /AGENTS.md

## Member list
index.ts: 主进程生命周期入口，装配安全窗口、workbench://app 与 workbench://media 协议及 12 个受限 IPC 通道
security.ts: 纯安全策略函数，校验受信任文档来源、应用资源键、受管媒体键并生成 CSP
fs-safe.ts: 受控文件 IO 基础模块，提供 SHA-256 哈希、原子写文件、目录刷盘与拒绝符号链接的常规文件读取
asset-store.ts: 唯一生产素材存储层，管理 SQLite schema、受管复制导入、缩略图按需补建、文件夹/标签/用途/待整理/回收站读写
library-backup.ts: 素材库灾备子模块，实现 VACUUM INTO 一致时点快照、SHA-256 清单核验与原子恢复回滚
image-meta.ts: 受支持图片格式表、MIME 映射与零原生依赖的纯 Node 图片尺寸头解析
session-store.ts: 工作空间设置持久化，提供只读失败保护、单写队列、原子替换与退出前 flush

[PROTOCOL]: Update this header on change, then check AGENTS.md

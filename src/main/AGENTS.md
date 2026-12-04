# src/main/
> L2 | Parent: /AGENTS.md

## Member list
index.ts: 主进程生命周期入口，装配安全窗口、workbench://app 与 workbench://media 协议及受限 IPC/外拖通道
security.ts: 纯安全策略函数，校验受信任文档来源、应用资源键、受管媒体键并生成 CSP
fs-safe.ts: 受控文件 IO 基础模块，提供 SHA-256 哈希、原子写文件、目录刷盘与拒绝符号链接的常规文件读取
asset-store.ts: 唯一生产素材存储层，管理 SQLite schema、受管复制导入、目录收集、原生外拖 staging 准备、路径缓存及进度/取消钩子
eagle-importer.ts: Eagle `.library` 只读无损迁库模块，解析嵌套文件夹、标签、来源、按 SHA-256 去重导入并支持进度与取消
import-queue.ts: 后台导入/迁库队列控制器（ImportJobManager），实现 FIFO 串行调度、事件循环让出、节流进度推送与 AbortSignal 取消
library-backup.ts: 素材库灾备子模块，实现 VACUUM INTO 一致时点快照、SHA-256 清单核验与原子恢复回滚
image-meta.ts: 受支持图片格式表、MIME 映射与零原生依赖的纯 Node 图片尺寸头解析
session-store.ts: 工作空间设置持久化，提供只读失败保护、单写队列、原子替换与退出前 flush

[PROTOCOL]: Update this header on change, then check AGENTS.md

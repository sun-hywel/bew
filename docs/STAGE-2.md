# 阶段 2 记录：本地真实素材库

日期：2026-11-30。本阶段在不破坏阶段 1 桌面骨架、双栏会话、浏览/多选规则与 Vercel 风格设计系统的前提下，将演示素材库替换为基于 **SQLite + 普通目录只复制托管** 的真实本地素材库。

## 1. 素材库位置与目录结构

- **默认位置（macOS）**：`/Users/am/Library/Application Support/素材工作台/library/`
- **测试隔离位置**：设置 `WORKBENCH_TEST_PROFILE=<临时目录>` 时，位于 `<临时目录>/library/`，不触碰个人库。
- **目录结构**：
  ```text
  <userData>/library/
  ├── library.sqlite            # SQLite 3 主数据库（WAL 模式、foreign_keys=ON、user_version=1）
  ├── objects/<aa>/<sha256>.<ext>  # 受管原件副本（内容寻址；只复制托管，绝不移动或改写原路径文件）
  └── thumbs/<aa>/<sha256>.jpg     # 派生 JPEG 缩略图（最大边 480px，用于网格/列表流畅浏览，可随时重建）
  ```

## 2. 生产数据模型（SQLite `user_version = 1`）

使用 Node / Electron 45 内置 `node:sqlite`（`DatabaseSync`），零额外原生 C++ 编译依赖：

- `assets`：`id`、`name`、`sha256`、`ext`、`mime`、`format`、`byte_size`、`width`、`height`、`storage_rel_path`、`thumb_rel_path`、`inbox`（0/1 标记，不是第二套库）、`source`、`original_filename`、`rights`、`created_at`、`updated_at`、`trashed_at`（为空表示正常，非空表示在回收站）
- `asset_purposes`：`(asset_id, purpose)`，约束 `purpose IN ('reference', 'usable')`；空集合即「未分类用途」
- `folders`：`id`、`name`、`created_at`、`updated_at`
- `asset_folders`：`(asset_id, folder_id)`，多对多关联，`ON DELETE CASCADE`
- `tags`：`id`、`name UNIQUE`、`created_at`
- `asset_tags`：`(asset_id, tag_id)`，多对多关联，`ON DELETE CASCADE`

**边界分离**：`Asset` 与画板 `BoardItem` 完全分离；演示画板仍保留阶段 1 内存态，未升级为生产白板。

## 3. 安全边界

- **只复制托管**：导入时以 `O_RDONLY | O_NOFOLLOW` 只读打开原路径文件并原子写入 `objects/`，拒绝符号链接、超限文件与不支持扩展名；原路径文件永不移动、替换或改写。
- **受控媒体协议**：通过 `workbench://media/objects/...` 与 `workbench://media/thumbs/...` 只读提供托管图片，`mediaKey()` 严格正则校验路径并 `realpath` 限制在 `library/` 目录内；renderer 不接触本机绝对路径，保持 `sandbox: true` 与 `contextIsolation: true`。

## 4. 备份与恢复协议

### 创建备份（设置 →「创建备份」）
1. 使用 SQLite `VACUUM INTO` 生成一致时点、自包含的 `library.sqlite` 快照（无需 WAL/SHM）。
2. 复制所有被引用的 `objects/` 受管文件，并逐文件核对 SHA-256 与数据库一致。
3. 写入 `manifest.json`（含 `formatVersion: 1`、`schemaVersion: 1`、`createdAt`、`dbSha256`、`assetCount`、`folderCount` 及每文件 `relPath`/`sha256`/`byteSize`）。
4. 全部写入完成后原子重命名为 `asset-workbench-backup-<时间戳>/`。

### 校验恢复（设置 →「从备份恢复」）
1. 校验 `manifest.json` 结构与版本，拒绝符号链接、路径穿越与高版本。
2. 逐项校验 `library.sqlite` 与全部 `objects/` 文件的 SHA-256 与字节大小；任何不一致立即中止，**不触碰现役库**。
3. 先在临时目录执行 SQLite `PRAGMA integrity_check` 及全量引用文件存在性检查。
4. 切换前自动将现役库完整复制保留为 `library-pre-restore-<时间戳>/`，再原子切换并重新打开。

## 5. 范围外（保留至后续阶段）

- 生产白板引擎、白板持久化与库/白板生产级拖放（阶段 3）
- Eagle 迁库、系统外拖到设计软件、网页收藏（阶段 4）
- 安装包、签名、公证、云同步、MCP、AI 搜索与本地模型（阶段 5+）

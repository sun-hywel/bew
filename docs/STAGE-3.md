# 阶段 3 记录：Excalidraw 生产白板与持久化

日期：2026-12-01。本阶段在保留阶段 1–2 骨架、双栏独立会话与本地 SQLite 素材库的前提下，按用户确认采纳 **Excalidraw** 作为生产白板引擎，打通白板持久化、受管图片引用水合、库与白板拖放及备份恢复。

## 1. 白板引擎选型与许可核验

| 项目 | 结论 |
| --- | --- |
| 包名与锁定版本 | `@excalidraw/excalidraw@0.18.1`（精确锁版，无浮动前缀） |
| 开源许可证 | **MIT**（允许商用分发，无水印限制） |
| React 兼容性 | `react: ^17.0.2 \|\| ^18.2.0 \|\| ^19.0.0`，兼容本仓库 React 19.3.1 |
| 离线资源 | 字体文件自托管至 `src/renderer/public/excalidraw/fonts/`，通过 `window.EXCALIDRAW_ASSET_PATH = './excalidraw/'` 加载；零外部 CDN 请求 |

## 2. 持久化模型（SQLite `user_version = 2`）

- 在 `<userData>/library/library.sqlite` 新增两张表，并支持从阶段 2（`user_version = 1`）自动无损迁移至 `user_version = 2`：
  - `boards`：`id`、`name`、`description`、`engine`（`'excalidraw'`）、`scene_json`（Excalidraw 元素 JSON 数组）、`created_at`、`updated_at`
  - `board_assets`：`(board_id, asset_id, instance_count)`，外键级联删除；用于建立白板与素材库之间的规范化引用索引
- **Asset 与 BoardItem 严格分离**：
  - `scene_json` 中的图片元素仅保存 `fileId = asset.id` 与 `customData.assetId = asset.id`，**绝不将图片 base64 二进制写入 SQLite**。
  - 打开白板时按需从 `workbench://media/objects/...` 水合图片到 Excalidraw 内存 `files` 缓存；删除画板或取下画板图片绝不影响素材库原件。
- **备份与恢复**：`library-backup.ts` 同步升级至 `schemaVersion = 2`（兼容恢复阶段 2 的 `schemaVersion = 1` 备份并自动迁移），`manifest.json` 增记 `boardCount`，一致时点快照自动覆盖所有生产画板。

## 3. 已打通交互

- 工作台与侧栏支持 **新建画板**、**重命名画板**、**删除画板**，关闭重开完整恢复。
- 白板工具栏与 Excalidraw 内置能力完整可用（形状、箭头、连线、文字、便签、自由绘制、平移缩放、按板撤销重做），自动同步浅色/深色主题与简体中文界面。
- 素材库 → 白板支持 **跨栏拖放**、**批量栏「加入画板」**、**白板「插入」弹窗**，松手/确认即落盘并在双栏同板场景下实时同步。
- 选中白板中的单个图片元素时，右侧唯一共享 `Inspector` 自动展示对应素材资料。

## 4. 范围外（保留至后续阶段）

- Eagle 迁库、系统原生外拖进设计软件、网页收藏（阶段 4）
- 大库虚拟滚动、后台导入队列、Mac 安装包与签名公证（阶段 5）

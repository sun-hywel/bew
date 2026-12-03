# 阶段 4 记录：原生外拖、快速入库与 Eagle 无损迁库

日期：2026-12-03。本阶段打通素材从外部进入工作台以及从工作台离开进入设计软件的真实桌面工作流，所有操作均严格保持沙箱隔离与原件只读安全边界。

## 1. 素材原生外拖（Figma / Finder / 设计软件）

- **安全机制**：渲染进程仅传递受管 `assetId[]` 到 `startAssetDrag`；主进程在 `AssetStore.prepareNativeDrag` 中通过 `realpathSync` 校验受管路径仍在 `library` 目录内后，将原件复制至 `<userData>/drag-staging/<uuid>/` 并清洗为可读文件名（保留原扩展名），再交由 `webContents.startDrag` 递交系统拖放，绝不暴露或移动 `objects/` 原件；超过 10 分钟的暂存批次自动清理并在退出时清除。
- **触发入口**：
  - 素材网格/列表：按住 `⌥ (Alt)` 拖拽图片（单张或多选均支持）；
  - 多选底部 `AssetBatchBar`：「拖出」按钮直接拖到外部软件；
  - 单图 `Inspector` 属性面板：「拖出到外部应用」按钮直接拖出。

## 2. Finder 拖入导入与剪贴板粘贴入库

- **Finder 拖入**：渲染层通过 `isExternalFileDrag` 识别来自系统的 `Files` 拖放；Preload 层的 `importDroppedFiles` 使用 Electron `webUtils.getPathForFile` 封闭提取真实路径后直传主进程；主进程 `collectImagePaths` 递归遍历文件夹（最多 6 层 / 500 项，跳过隐藏目录与符号链接），导入当前浏览的文件夹或「待整理」；拖入白板时自动在落点坐标创建画板图片引用。
- **剪贴板粘贴（`Cmd+V`）**：`useShortcuts` 监听全局 `paste`（自动避开输入框、IME、弹窗与 Excalidraw 白板内部粘贴），支持 macOS Finder 复制的文件路径（`NSFilenamesPboardType` / `public.file-url`）与系统截图图像（`clipboard.readImage`），一键入库。

## 3. Eagle `.library` 一键无损迁库

- 实现于 `src/main/eagle-importer.ts`，严格只读解析用户选定的 `.library` 目录并拒绝符号链接：
  - 递归解析 `metadata.json` 中的 `folders` 树，映射为本地文件夹（嵌套路径拼接为 `父 / 子`）；
  - 遍历 `images/*.info`，跳过 `isDeleted: true` 与 `*_thumbnail.*`，读取真实原图与标签/来源；
  - 按 `SHA-256` 自动去重并增量合并标签与文件夹归属，绝不修改或移动源 Eagle 目录。
- 入口位于窗格右上角「更多操作 → 从 Eagle 迁库…」与「工作空间设置 → Eagle 迁库」。

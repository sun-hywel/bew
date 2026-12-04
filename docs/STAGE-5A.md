# 阶段 5A 记录：大库性能优化、后台导入队列与高级筛选

日期：2026-12-04。本阶段面向千级至万级素材库的日常流畅使用，围绕渲染虚拟化、状态/I/O 去瓶颈、异步可取消任务队列以及多维高级筛选进行系统性优化。

## 1. 虚拟滚动与渲染性能基线

- **网格与列表虚拟窗口（`src/renderer/src/hooks/useVirtualWindow.ts` / `src/renderer/src/components/AssetView.tsx`）**：
  - **网格视图**：按容器宽度响应式计算列数（2–5 列）与固定行高（`246px`），仅渲染视口上下 `overscan = 3` 行，DOM 节点数量恒定在数十个以内。
  - **列表视图**：使用 `sticky` 表头与上下占位行（`overscan = 6`），支持万级素材顺滑滚动。
  - **滚动解耦与稳定记忆**：滚动事件通过 `requestAnimationFrame` 节流局部重算虚拟窗口，并在停止滚动 150ms 后才持久化 `scrollTop`，消除原每次 `onScroll` 触发全应用重渲染及磁盘原子写的卡顿；卡片/列表行通过 `React.memo` 与稳定回调避免多选时全列表重绘。
- **统计与过滤去重（`src/renderer/src/hooks/useWorkbench.tsx` / `src/renderer/src/components/Sidebar.tsx` / `src/shared/demo.ts`）**：
  - 在 `useWorkbench` 中以单遍 `O(N)` `useMemo` 预计算 `libraryStats`（全部/待整理/回收站/文件夹/用途/标签/可用格式及 `assetById` 索引），消除侧栏每次渲染重复扫描全库。
  - `Pane` 对 `visibleAssets` 结果做 `useMemo` 记忆化，并将结果透传给 `AssetView`；`visibleAssets` 在空搜索词时跳过 `normalize('NFC')` 与目录名拼接。
- **浮窗防卡顿与媒体路径缓存（`src/renderer/src/components/Overlays.tsx` / `src/main/asset-store.ts`）**：
  - `InsertPanel` 与 `SearchPanel` 改为分页增量加载、使用缩略图并添加 `loading="lazy"`；`AssetStore` 缓存 `rootReal` 与已创建分片目录，减少 `workbench://media` 与批量写入时的系统调用。

## 2. 异步导入 / 迁库队列与进度反馈

- **队列调度与取消（`src/main/import-queue.ts` / `src/main/eagle-importer.ts`）**：
  - 主进程 `ImportJobManager` 按 FIFO 串行调度文件选择器导入、Finder 拖入导入（上限提升至 5000 路径）、剪贴板文件导入与 Eagle `.library` 迁库。
  - 文件遍历与导入循环定期通过 `setImmediate` 让出事件循环，保持窗口界面、图片协议加载与取消指令响应；`workbench:job-progress` 每 80ms 节流推送进度，`workbench:cancel-job` 支持随时取消并保留已完成项。
- **底部任务进度卡片（`src/renderer/src/components/TaskProgressCard.tsx`）**：
  - 右下角悬浮展示排队/扫描/处理/完成/取消状态、进度条、当前文件名与「取消」按钮，任务结束后 3.5 秒自动收起。

## 3. 多维高级筛选

- **契约与向后兼容（`src/shared/contracts.ts` / `src/shared/workspace.ts`）**：
  - 在 `PaneContext` 中新增严格的 `filters` 字段（提供默认值以兼容既有 `workspace-v1.json`），支持 **画面比例**（横图/竖图/方图）、**分辨率尺寸**（小图 `<800px` / 中图 `800–2K` / 大图 `≥2K`）、**格式**、**导入时间**（今天/近 7 天/近 30 天）、**快速筛选项**（无标签 / 未归类）以及 **排序**（最新/最早/名称/体积/分辨率）。
- **紧凑筛选条（`src/renderer/src/components/AssetFilterBar.tsx` / `src/renderer/src/components/PaneToolbar.tsx`）**：
  - 工具栏新增「高级筛选」开关，展开后位于内容区顶部，不占用工具栏单行高度；存在激活筛选条件时自动保持可见并提供一键「重置筛选」。

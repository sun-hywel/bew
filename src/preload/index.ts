/**
 * [INPUT]: 依赖 Electron contextBridge/ipcRenderer/webUtils 与 shared/contracts 的 DesktopAPI/channels 类型。
 * [OUTPUT]: 在 window.desktop 冻结暴露受限桌面业务方法（工作空间、素材库、原生外拖、拖入导入、剪贴板入库与 Eagle 迁库）。
 * [POS]: 沙箱 preload 唯一边界；零第三方运行时依赖，不向页面暴露路径、Node、Electron 或通用 IPC；拖入 File 对象在此封闭提取路径。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import type { channels as ContractChannels, DesktopAPI, ImportJobProgress } from '../shared/contracts'

// 沙箱 preload 不能在运行时 require zod，此处仅保留类型对齐的通道字面量
const channels: typeof ContractChannels = {
  health: 'workbench:health',
  readWorkspace: 'workbench:read-workspace',
  saveWorkspace: 'workbench:save-workspace',
  readLibrary: 'workbench:read-library',
  importAssets: 'workbench:import-assets',
  importFilePaths: 'workbench:import-file-paths',
  importClipboard: 'workbench:import-clipboard',
  importImageData: 'workbench:import-image-data',
  importEagleLibrary: 'workbench:import-eagle-library',
  cancelJob: 'workbench:cancel-job',
  jobProgress: 'workbench:job-progress',
  startAssetDrag: 'workbench:start-asset-drag',
  updateAsset: 'workbench:update-asset',
  batchAssets: 'workbench:batch-assets',
  createFolder: 'workbench:create-folder',
  renameFolder: 'workbench:rename-folder',
  deleteFolder: 'workbench:delete-folder',
  createBoard: 'workbench:create-board',
  renameBoard: 'workbench:rename-board',
  deleteBoard: 'workbench:delete-board',
  saveBoardScene: 'workbench:save-board-scene',
  backupLibrary: 'workbench:backup-library',
  restoreLibrary: 'workbench:restore-library',
}

const api: DesktopAPI = Object.freeze({
  health: () => ipcRenderer.invoke(channels.health),
  readWorkspace: () => ipcRenderer.invoke(channels.readWorkspace),
  saveWorkspace: workspace => ipcRenderer.invoke(channels.saveWorkspace, workspace),
  readLibrary: () => ipcRenderer.invoke(channels.readLibrary),
  importAssets: options => ipcRenderer.invoke(channels.importAssets, options),
  importDroppedFiles: (files, options) => {
    const paths = files
      .map(file => {
        try { return webUtils.getPathForFile(file) } catch { return '' }
      })
      .filter(Boolean)
    return paths.length
      ? ipcRenderer.invoke(channels.importFilePaths, { ...options, paths })
      : Promise.resolve({ ok: true, value: null })
  },
  importClipboard: options => ipcRenderer.invoke(channels.importClipboard, options),
  importImageData: input => ipcRenderer.invoke(channels.importImageData, input),
  importEagleLibrary: () => ipcRenderer.invoke(channels.importEagleLibrary),
  cancelJob: jobId => ipcRenderer.invoke(channels.cancelJob, { jobId }),
  onJobProgress: listener => {
    const handler = (_event: IpcRendererEvent, progress: ImportJobProgress) => listener(progress)
    ipcRenderer.on(channels.jobProgress, handler)
    return () => {
      ipcRenderer.removeListener(channels.jobProgress, handler)
    }
  },
  startAssetDrag: ids => {
    ipcRenderer.send(channels.startAssetDrag, { ids })
  },
  updateAsset: input => ipcRenderer.invoke(channels.updateAsset, input),
  batchAssets: input => ipcRenderer.invoke(channels.batchAssets, input),
  createFolder: name => ipcRenderer.invoke(channels.createFolder, name),
  renameFolder: input => ipcRenderer.invoke(channels.renameFolder, input),
  deleteFolder: id => ipcRenderer.invoke(channels.deleteFolder, id),
  createBoard: input => ipcRenderer.invoke(channels.createBoard, input),
  renameBoard: input => ipcRenderer.invoke(channels.renameBoard, input),
  deleteBoard: id => ipcRenderer.invoke(channels.deleteBoard, id),
  saveBoardScene: input => ipcRenderer.invoke(channels.saveBoardScene, input),
  backupLibrary: () => ipcRenderer.invoke(channels.backupLibrary),
  restoreLibrary: () => ipcRenderer.invoke(channels.restoreLibrary),
})
contextBridge.exposeInMainWorld('desktop', api)

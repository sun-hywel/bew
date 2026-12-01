/**
 * [INPUT]: 依赖 Electron contextBridge/ipcRenderer 与 shared/contracts 的 DesktopAPI 类型及 channels。
 * [OUTPUT]: 在 window.desktop 冻结暴露 12 个受限桌面业务方法。
 * [POS]: 沙箱 preload 唯一边界；不向页面暴露路径、Node、Electron 或通用 IPC。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopAPI } from '../shared/contracts'

const api: DesktopAPI = Object.freeze({
  health: () => ipcRenderer.invoke('workbench:health'),
  readWorkspace: () => ipcRenderer.invoke('workbench:read-workspace'),
  saveWorkspace: workspace => ipcRenderer.invoke('workbench:save-workspace', workspace),
  readLibrary: () => ipcRenderer.invoke('workbench:read-library'),
  importAssets: options => ipcRenderer.invoke('workbench:import-assets', options),
  importImageData: input => ipcRenderer.invoke('workbench:import-image-data', input),
  updateAsset: input => ipcRenderer.invoke('workbench:update-asset', input),
  batchAssets: input => ipcRenderer.invoke('workbench:batch-assets', input),
  createFolder: name => ipcRenderer.invoke('workbench:create-folder', name),
  renameFolder: input => ipcRenderer.invoke('workbench:rename-folder', input),
  deleteFolder: id => ipcRenderer.invoke('workbench:delete-folder', id),
  createBoard: input => ipcRenderer.invoke('workbench:create-board', input),
  renameBoard: input => ipcRenderer.invoke('workbench:rename-board', input),
  deleteBoard: id => ipcRenderer.invoke('workbench:delete-board', id),
  saveBoardScene: input => ipcRenderer.invoke('workbench:save-board-scene', input),
  backupLibrary: () => ipcRenderer.invoke('workbench:backup-library'),
  restoreLibrary: () => ipcRenderer.invoke('workbench:restore-library'),
})
contextBridge.exposeInMainWorld('desktop', api)

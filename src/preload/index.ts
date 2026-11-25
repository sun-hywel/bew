/**
 * [INPUT]: Electron contextBridge / ipcRenderer；共享 DesktopAPI 类型。
 * [OUTPUT]: window.desktop 的三个固定业务方法。
 * [POS]: 沙箱 preload；不向页面暴露路径、Node、Electron 或通用 IPC。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopAPI } from '../shared/contracts'

const api: DesktopAPI = Object.freeze({
  health: () => ipcRenderer.invoke('workbench:health'),
  readWorkspace: () => ipcRenderer.invoke('workbench:read-workspace'),
  saveWorkspace: workspace => ipcRenderer.invoke('workbench:save-workspace', workspace),
})
contextBridge.exposeInMainWorld('desktop', api)

/**
 * [INPUT]: Electron 受控系统能力、security 策略、SessionStore 与共享 IPC 契约。
 * [OUTPUT]: 安全桌面窗口、固定 IPC、只读应用资源协议与工作空间设置保存。
 * [POS]: main 生命周期入口；preload 是唯一 renderer 能力桥。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { app, BrowserWindow, ipcMain, Menu, protocol, session } from 'electron'
import { readdir, realpath, open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { channels, failure, workspaceSchema, type Result } from '../shared/contracts'
import { contentSecurityPolicy, isTrustedDocument, resourceKey } from './security'
import { SessionStore } from './session-store'

protocol.registerSchemesAsPrivileged([{ scheme: 'workbench', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }])
app.setName('素材工作台')
const directory = fileURLToPath(new URL('.', import.meta.url))
const testProfile = !app.isPackaged && process.env.WORKBENCH_TEST_PROFILE
app.setPath('userData', testProfile || join(app.getPath('appData'), '素材工作台'))
const store = new SessionStore(app.getPath('userData'))
let window: BrowserWindow | null = null
let quitReady = false
const devUrl = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
const devOrigin = devUrl && new URL(devUrl).origin
if (devUrl && !/^http:\/\/127\.0\.0\.1:5173\/?$/.test(devUrl)) throw new Error('开发服务必须使用固定本机来源')

async function resources(root: string, prefix = ''): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue
    const key = prefix + entry.name
    if (entry.isDirectory()) for (const [k, v] of await resources(join(root, entry.name), `${key}/`)) files.set(k, v)
    else if (entry.isFile() && /\.(html|js|css|jpg|png|svg|woff2)$/.test(entry.name)) files.set(key, await realpath(join(root, entry.name)))
  }
  return files
}

async function registerResources(): Promise<void> {
  const files = await resources(join(directory, '../renderer'))
  protocol.handle('workbench', async request => {
    const key = resourceKey(request.url, new Set(files.keys()))
    if (!key) return new Response('资源不可用', { status: 403 })
    try {
      const handle = await open(files.get(key)!, constants.O_RDONLY | constants.O_NOFOLLOW)
      try {
        if (!(await handle.stat()).isFile()) return new Response('资源不可用', { status: 403 })
        const bytes = new Uint8Array(await handle.readFile())
        const types: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' }
        return new Response(bytes, { headers: { 'Content-Type': types[key.split('.').at(-1)!] ?? 'application/octet-stream', 'Content-Security-Policy': contentSecurityPolicy(), 'X-Content-Type-Options': 'nosniff' } })
      } finally { await handle.close() }
    } catch { return new Response('资源读取失败', { status: 404 }) }
  })
}

function registerIPC(): void {
  const handlers: Array<[string, (args: unknown[]) => Promise<Result<unknown>>]> = [
    [channels.health, async args => args.length ? failure('INVALID_ARGUMENT', '健康检查不接受参数。') : ({ ok: true, value: {
      platform: process.platform, arch: process.arch, electron: process.versions.electron,
      chromium: process.versions.chrome, node: process.versions.node, sandbox: app.getAppMetrics().find(metric => metric.pid === window?.webContents.getOSProcessId())?.sandboxed === true,
    } })],
    [channels.readWorkspace, async args => args.length ? failure('INVALID_ARGUMENT', '读取不接受参数。') : store.read()],
    [channels.saveWorkspace, async args => {
      if (args.length !== 1) return failure('INVALID_ARGUMENT', '保存参数无效。')
      const result = workspaceSchema.safeParse(args[0])
      return result.success ? store.save(result.data) : failure('INVALID_ARGUMENT', '工作空间参数无效。')
    }],
  ]
  for (const [channel, handler] of handlers) ipcMain.handle(channel, async (event, ...args: unknown[]) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isTrustedDocument(event.senderFrame.url, devOrigin || undefined)) return failure('FORBIDDEN', '调用来源不受信任。')
    try { return await handler(args) } catch { return failure('READ_FAILED', '桌面操作失败，请重试。') }
  })
}

function createWindow(): void {
  window = new BrowserWindow({
    width: 1440, height: 900, minWidth: 780, minHeight: 600, title: '素材工作台',
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 12 }, show: false,
    webPreferences: { preload: join(directory, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, allowRunningInsecureContent: false, spellcheck: false },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => { if (!isTrustedDocument(url, devOrigin || undefined)) event.preventDefault() })
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  window.once('ready-to-show', () => window?.show())
  window.on('closed', () => { window = null })
  if (devUrl) void window.loadURL(devUrl)
  else void window.loadURL('workbench://app/index.html')
}

void app.whenReady().then(async () => {
if (!devUrl) await registerResources()
session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
session.defaultSession.setPermissionCheckHandler(() => false)
session.defaultSession.on('will-download', event => event.preventDefault())
session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
  const url = new URL(details.url)
  const allowed = url.protocol === 'workbench:' && url.hostname === 'app' || Boolean(devOrigin && url.origin === devOrigin)
  callback({ cancel: !allowed })
})
session.defaultSession.webRequest.onHeadersReceived((details, callback) => callback({ responseHeaders: {
  ...details.responseHeaders, 'Content-Security-Policy': [contentSecurityPolicy(devOrigin || undefined)], 'X-Content-Type-Options': ['nosniff'],
} }))
registerIPC()
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: '素材工作台', submenu: [{ role: 'about', label: '关于素材工作台' }, { type: 'separator' }, { role: 'hide', label: '隐藏素材工作台' }, { role: 'quit', label: '退出素材工作台' }] },
  { label: '编辑', submenu: [{ role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' }, { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' }, { role: 'selectAll', label: '全选' }] },
  { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'zoom', label: '缩放' }, { role: 'togglefullscreen', label: '全屏' }] },
]))
createWindow()
app.on('activate', () => { if (!window) createWindow() })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('before-quit', event => {
  if (quitReady) return
  event.preventDefault()
  void store.flush().finally(() => { quitReady = true; app.quit() })
})

}).catch(error => { console.error('桌面初始化失败', error); app.exit(1) })

/**
 * [INPUT]: 依赖 Electron 主进程能力、security 策略、SessionStore、AssetStore、image-meta 与 shared/contracts。
 * [OUTPUT]: 启动安全桌面窗口、workbench://app 与 workbench://media 协议及 12 个受限 IPC 通道。
 * [POS]: main 进程生命周期入口；preload 是唯一向 renderer 暴露能力的桥接层。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, protocol, session } from 'electron'
import { readdir, realpath, rm, open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ZodType } from 'zod'
import {
  batchAssetsSchema,
  cancelJobSchema,
  channels,
  createBoardSchema,
  failure,
  folderNameSchema,
  importFilePathsSchema,
  importImageDataSchema,
  importOptionsSchema,
  renameBoardSchema,
  renameFolderSchema,
  safeIdSchema,
  saveBoardSceneSchema,
  startAssetDragSchema,
  updateAssetSchema,
  workspaceSchema,
  type EagleImportSummary,
  type ImportSummary,
  type Result,
} from '../shared/contracts'
import { contentSecurityPolicy, isTrustedDocument, mediaKey, resourceKey } from './security'
import { SessionStore } from './session-store'
import { AssetStore, collectImagePaths } from './asset-store'
import { ImportJobManager } from './import-queue'
import { SUPPORTED_IMAGE_EXTENSIONS } from './image-meta'

protocol.registerSchemesAsPrivileged([{ scheme: 'workbench', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }])
app.setName('素材工作台')
const directory = fileURLToPath(new URL('.', import.meta.url))
const testProfile = !app.isPackaged && process.env.WORKBENCH_TEST_PROFILE
app.setPath('userData', testProfile || join(app.getPath('appData'), '素材工作台'))
const store = new SessionStore(app.getPath('userData'))
const assetStore = new AssetStore(join(app.getPath('userData'), 'library'), {
  inspect(buffer) {
    const img = nativeImage.createFromBuffer(buffer)
    if (img.isEmpty()) return null
    const size = img.getSize()
    return size.width > 0 && size.height > 0 ? size : null
  },
  thumbnail(buffer, maxEdge) {
    const img = nativeImage.createFromBuffer(buffer)
    if (img.isEmpty()) return null
    const { width, height } = img.getSize()
    if (width <= 0 || height <= 0) return null
    const resized = width > maxEdge || height > maxEdge
      ? (width >= height ? img.resize({ width: maxEdge }) : img.resize({ height: maxEdge }))
      : img
    return resized.toJPEG(82)
  },
})
let libraryReady: Promise<Result<unknown>> | null = null
const ensureLibrary = () => (libraryReady ??= assetStore.init())
const dragStagingDir = join(app.getPath('userData'), 'drag-staging')
const FALLBACK_DRAG_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
let window: BrowserWindow | null = null
const importQueue = new ImportJobManager(progress => {
  if (window && !window.isDestroyed()) {
    window.webContents.send(channels.jobProgress, progress)
  }
})

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

async function readClipboardPayload(): Promise<{ filePaths: string[]; imageDataUrl: string | null }> {
  const filePaths: string[] = []
  let imageDataUrl: string | null = null
  const items = await clipboard.read().catch(() => [])
  for (const item of items) {
    if (item.types.includes('text/uri-list')) {
      try {
        const text = await (await item.getType('text/uri-list')).text()
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim()
          if (trimmed.startsWith('file://')) filePaths.push(fileURLToPath(trimmed))
        }
      } catch { /* ignore */ }
    }
    const nsFilesType = item.types.find(t => t.includes('NSFilenamesPboardType'))
    if (!filePaths.length && nsFilesType) {
      try {
        const entry = await item.getType(nsFilesType)
        if (entry instanceof Blob) {
          const rawPlist = await entry.text()
          if (rawPlist.includes('<plist') && rawPlist.includes('<string>')) {
            const matches = [...rawPlist.matchAll(/<string>([^<]+)<\/string>/g)]
            for (const m of matches) {
              const p = decodeXmlEntities(m[1]!).trim()
              if (p) filePaths.push(p)
            }
          }
        }
      } catch { /* ignore */ }
    }
    const fileUrlType = item.types.find(t => t.includes('public.file-url'))
    if (!filePaths.length && fileUrlType) {
      try {
        const entry = await item.getType(fileUrlType)
        if (entry instanceof Blob) {
          const url = (await entry.text()).trim()
          if (url.startsWith('file://')) filePaths.push(fileURLToPath(url))
        }
      } catch { /* ignore */ }
    }
    if (!imageDataUrl) {
      const imageType = item.types.find(t => /^image\/(png|jpeg|jpg|webp|gif|bmp|svg\+xml)$/i.test(t))
      if (imageType) {
        try {
          const blob = await item.getType(imageType)
          if (blob instanceof Blob) {
            const buf = Buffer.from(await blob.arrayBuffer())
            if (buf.length > 0) {
              const normalizedMime = imageType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : imageType.toLowerCase()
              imageDataUrl = `data:${normalizedMime};base64,${buf.toString('base64')}`
            }
          }
        } catch { /* ignore */ }
      }
    }
  }
  return { filePaths, imageDataUrl }
}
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

/* ========================================================================== *
 *  受控协议与静态文件响应
 * ========================================================================== */

const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', woff2: 'font/woff2',
}

async function serveLocalFile(
  filePath: string,
  ext: string,
  extraHeaders: Record<string, string>,
  errorPrefix: string,
): Promise<Response> {
  try {
    const handle = await open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      if (!(await handle.stat()).isFile()) return new Response(`${errorPrefix}不可用`, { status: 403 })
      const bytes = new Uint8Array(await handle.readFile())
      return new Response(bytes, {
        headers: {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
          ...extraHeaders,
        },
      })
    } finally {
      await handle.close()
    }
  } catch {
    return new Response(`${errorPrefix}读取失败`, { status: 404 })
  }
}

async function registerResources(): Promise<void> {
  const files = devUrl ? new Map<string, string>() : await resources(join(directory, '../renderer'))
  const allowedKeys = new Set(files.keys())
  protocol.handle('workbench', async request => {
    const media = mediaKey(request.url)
    if (media) {
      await ensureLibrary()
      const target = await assetStore.ensureMediaFile(media)
      if (!target) return new Response('素材不可用', { status: 404 })
      const ext = media.split('.').at(-1)!.toLowerCase()
      return serveLocalFile(target, ext, { 'Cache-Control': 'private, max-age=31536000, immutable' }, '素材')
    }
    if (devUrl) return new Response('资源不可用', { status: 403 })
    const key = resourceKey(request.url, allowedKeys)
    if (!key) return new Response('资源不可用', { status: 403 })
    const ext = key.split('.').at(-1)!
    return serveLocalFile(files.get(key)!, ext, { 'Content-Security-Policy': contentSecurityPolicy() }, '资源')
  })
}

/* ========================================================================== *
 *  受限 IPC 注册
 * ========================================================================== */

function withLibraryInput<T>(
  schema: ZodType<T>,
  invalidMessage: string,
  run: (data: T) => Result<unknown> | Promise<Result<unknown>>,
): (args: unknown[]) => Promise<Result<unknown>> {
  return async args => {
    if (args.length !== 1) return failure('INVALID_ARGUMENT', invalidMessage)
    const parsed = schema.safeParse(args[0])
    if (!parsed.success) return failure('INVALID_ARGUMENT', invalidMessage)
    const init = await ensureLibrary()
    return init.ok ? run(parsed.data) : init
  }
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
    [channels.readLibrary, async args => {
      if (args.length) return failure('INVALID_ARGUMENT', '读取素材库不接受参数。')
      const init = await ensureLibrary()
      return init.ok ? { ok: true, value: assetStore.readSnapshot() } : init
    }],
    [channels.importAssets, async args => {
      if (args.length > 1) return failure('INVALID_ARGUMENT', '导入参数无效。')
      const parsed = importOptionsSchema.safeParse(args[0] ?? {})
      if (!parsed.success) return failure('INVALID_ARGUMENT', '导入参数无效。')
      const init = await ensureLibrary()
      if (!init.ok) return init
      if (!window) return failure('READ_FAILED', '窗口不可用。')
      const picked = await dialog.showOpenDialog(window, {
        title: '导入图片素材',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: '图片', extensions: SUPPORTED_IMAGE_EXTENSIONS }],
      })
      if (picked.canceled || !picked.filePaths.length) return { ok: true, value: null }
      return importQueue.enqueue<Result<ImportSummary>>(
        'import-files',
        `导入 ${picked.filePaths.length} 个文件`,
        async ({ signal, report }) => {
          const result = await assetStore.importFiles(picked.filePaths, parsed.data, {
            signal,
            onProgress: update => report({ phase: 'running', ...update }),
          })
          if (!result.ok) report({ phase: 'failed', error: result.error.message })
          return result
        },
        () => ({ ok: true, value: { imported: [], skipped: 0, cancelled: true, library: assetStore.readSnapshot() } }),
      )
    }],
    [channels.importFilePaths, withLibraryInput(importFilePathsSchema, '拖入文件参数无效。', async data => {
      return importQueue.enqueue<Result<ImportSummary>>(
        'import-drop',
        '拖入导入素材',
        async ({ signal, report }) => {
          report({ phase: 'scanning', currentItem: '正在扫描目录…' })
          const collected = await collectImagePaths(data.paths, 5000, 6, signal)
          if (signal.aborted || !collected.files.length) {
            return {
              ok: true,
              value: {
                imported: [],
                skipped: collected.skipped,
                ...(signal.aborted ? { cancelled: true } : {}),
                library: assetStore.readSnapshot(),
              },
            }
          }
          const imported = await assetStore.importFiles(collected.files, { folderId: data.folderId, inbox: data.inbox }, {
            signal,
            onProgress: update => report({
              phase: 'running',
              total: update.total,
              processed: update.processed,
              imported: update.imported,
              skipped: update.skipped + collected.skipped,
              currentItem: update.currentItem,
            }),
          })
          if (!imported.ok) {
            report({ phase: 'failed', error: imported.error.message })
            return imported
          }
          return {
            ok: true,
            value: {
              ...imported.value,
              skipped: imported.value.skipped + collected.skipped,
            },
          }
        },
        () => ({ ok: true, value: { imported: [], skipped: 0, cancelled: true, library: assetStore.readSnapshot() } }),
      )
    })],
    [channels.importClipboard, async args => {
      if (args.length > 1) return failure('INVALID_ARGUMENT', '剪贴板参数无效。')
      const parsed = importOptionsSchema.safeParse(args[0] ?? {})
      if (!parsed.success) return failure('INVALID_ARGUMENT', '剪贴板参数无效。')
      const init = await ensureLibrary()
      if (!init.ok) return init
      const { filePaths, imageDataUrl } = await readClipboardPayload()
      if (filePaths.length) {
        return importQueue.enqueue<Result<ImportSummary | null>>(
          'import-clipboard',
          '剪贴板文件导入',
          async ({ signal, report }) => {
            report({ phase: 'scanning', currentItem: '正在扫描剪贴板文件…' })
            const collected = await collectImagePaths(filePaths, 5000, 6, signal)
            if (signal.aborted) {
              return { ok: true, value: { imported: [], skipped: collected.skipped, cancelled: true, library: assetStore.readSnapshot() } }
            }
            if (collected.files.length) {
              const imported = await assetStore.importFiles(collected.files, parsed.data, {
                signal,
                onProgress: update => report({
                  phase: 'running',
                  total: update.total,
                  processed: update.processed,
                  imported: update.imported,
                  skipped: update.skipped + collected.skipped,
                  currentItem: update.currentItem,
                }),
              })
              if (!imported.ok) {
                report({ phase: 'failed', error: imported.error.message })
                return imported
              }
              return {
                ok: true,
                value: { ...imported.value, skipped: imported.value.skipped + collected.skipped },
              }
            }
            if (!imageDataUrl) {
              return collected.skipped
                ? { ok: true, value: { imported: [], skipped: collected.skipped, library: assetStore.readSnapshot() } }
                : { ok: true, value: null }
            }
            const now = new Date().toISOString().slice(11, 19).replace(/:/g, '')
            const saved = await assetStore.importImageData({
              dataUrl: imageDataUrl,
              name: `剪贴板图片 ${now}`,
              source: '剪贴板粘贴',
              folderId: parsed.data.folderId,
              inbox: parsed.data.inbox ?? true,
            })
            if (!saved.ok) {
              report({ phase: 'failed', error: saved.error.message })
              return saved
            }
            return {
              ok: true,
              value: { imported: [saved.value.asset], skipped: 0, library: saved.value.library },
            }
          },
          () => ({ ok: true, value: { imported: [], skipped: 0, cancelled: true, library: assetStore.readSnapshot() } }),
        )
      }
      if (!imageDataUrl) return { ok: true, value: null }
      const now = new Date().toISOString().slice(11, 19).replace(/:/g, '')
      const saved = await assetStore.importImageData({
        dataUrl: imageDataUrl,
        name: `剪贴板图片 ${now}`,
        source: '剪贴板粘贴',
        folderId: parsed.data.folderId,
        inbox: parsed.data.inbox ?? true,
      })
      if (!saved.ok) return saved
      return {
        ok: true,
        value: { imported: [saved.value.asset], skipped: 0, library: saved.value.library },
      }
    }],
    [channels.importEagleLibrary, async args => {
      if (args.length) return failure('INVALID_ARGUMENT', '迁库不接受参数。')
      const init = await ensureLibrary()
      if (!init.ok) return init
      if (!window) return failure('READ_FAILED', '窗口不可用。')
      const picked = await dialog.showOpenDialog(window, {
        title: '选择 Eagle 素材库（.library 目录）',
        properties: ['openDirectory'],
      })
      if (picked.canceled || !picked.filePaths[0]) return { ok: true, value: null }
      const eagleDir = picked.filePaths[0]
      return importQueue.enqueue<Result<EagleImportSummary>>(
        'eagle-migrate',
        'Eagle 迁库',
        async ({ signal, report }) => {
          report({ phase: 'scanning', currentItem: '正在解析目录结构…' })
          const result = await assetStore.importEagleLibrary(eagleDir, {
            signal,
            onProgress: update => report({ phase: 'running', ...update }),
          })
          if (!result.ok) report({ phase: 'failed', error: result.error.message })
          return result
        },
        () => ({
          ok: true,
          value: { imported: 0, deduplicated: 0, skipped: 0, foldersCreated: 0, tagsLinked: 0, cancelled: true, library: assetStore.readSnapshot() },
        }),
      )
    }],
    [channels.cancelJob, async args => {
      if (args.length !== 1) return failure('INVALID_ARGUMENT', '取消任务参数无效。')
      const parsed = cancelJobSchema.safeParse(args[0])
      if (!parsed.success) return failure('INVALID_ARGUMENT', '取消任务参数无效。')
      return { ok: true, value: importQueue.cancel(parsed.data.jobId) }
    }],
    [channels.importImageData, withLibraryInput(importImageDataSchema, '粘贴图片数据无效。', data => assetStore.importImageData(data))],
    [channels.updateAsset, withLibraryInput(updateAssetSchema, '素材更新参数无效。', data => assetStore.updateAsset(data))],
    [channels.batchAssets, withLibraryInput(batchAssetsSchema, '批量整理参数无效。', data => assetStore.batchAssets(data))],
    [channels.createFolder, withLibraryInput(folderNameSchema, '文件夹名称无效。', name => assetStore.createFolder(name))],
    [channels.renameFolder, withLibraryInput(renameFolderSchema, '重命名参数无效。', data => assetStore.renameFolder(data.id, data.name))],
    [channels.deleteFolder, withLibraryInput(safeIdSchema, '文件夹标识无效。', id => assetStore.deleteFolder(id))],
    [channels.createBoard, async args => {
      if (args.length > 1) return failure('INVALID_ARGUMENT', '新建画板参数无效。')
      const parsed = createBoardSchema.safeParse(args[0] ?? {})
      if (!parsed.success) return failure('INVALID_ARGUMENT', '新建画板参数无效。')
      const init = await ensureLibrary()
      return init.ok ? assetStore.createBoard(parsed.data) : init
    }],
    [channels.renameBoard, withLibraryInput(renameBoardSchema, '画板重命名参数无效。', data => assetStore.renameBoard(data))],
    [channels.deleteBoard, withLibraryInput(safeIdSchema, '画板标识无效。', id => assetStore.deleteBoard(id))],
    [channels.saveBoardScene, withLibraryInput(saveBoardSceneSchema, '画板场景参数无效。', data => assetStore.saveBoardScene(data))],
    [channels.backupLibrary, async args => {
      if (args.length) return failure('INVALID_ARGUMENT', '备份不接受参数。')
      const init = await ensureLibrary()
      if (!init.ok) return init
      if (!window) return failure('WRITE_FAILED', '窗口不可用。')
      const picked = await dialog.showOpenDialog(window, {
        title: '选择备份存放目录',
        properties: ['openDirectory', 'createDirectory'],
      })
      if (picked.canceled || !picked.filePaths[0]) return { ok: true, value: null }
      return assetStore.createBackup(picked.filePaths[0])
    }],
    [channels.restoreLibrary, async args => {
      if (args.length) return failure('INVALID_ARGUMENT', '恢复不接受参数。')
      if (!window) return failure('READ_FAILED', '窗口不可用。')
      const picked = await dialog.showOpenDialog(window, {
        title: '选择要恢复的备份目录',
        properties: ['openDirectory'],
      })
      if (picked.canceled || !picked.filePaths[0]) return { ok: true, value: null }
      const restored = await assetStore.restoreBackup(picked.filePaths[0])
      if (restored.ok) libraryReady = Promise.resolve(restored)
      return restored
    }],
  ]
  for (const [channel, handler] of handlers) ipcMain.handle(channel, async (event, ...args: unknown[]) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isTrustedDocument(event.senderFrame.url, devOrigin || undefined)) return failure('FORBIDDEN', '调用来源不受信任。')
    try { return await handler(args) } catch { return failure('READ_FAILED', '桌面操作失败，请重试。') }
  })

  ipcMain.on(channels.startAssetDrag, (event, raw: unknown) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !isTrustedDocument(event.senderFrame.url, devOrigin || undefined)) return
    const parsed = startAssetDragSchema.safeParse(raw)
    if (!parsed.success) return
    const prepared = assetStore.prepareNativeDrag(parsed.data.ids, dragStagingDir)
    if (!prepared || !prepared.files.length) return
    let icon = prepared.iconPath ? nativeImage.createFromPath(prepared.iconPath) : nativeImage.createEmpty()
    if (icon.isEmpty()) {
      icon = nativeImage.createFromDataURL(FALLBACK_DRAG_ICON)
    } else {
      const size = icon.getSize()
      if (size.width > 64 || size.height > 64) {
        icon = size.width >= size.height ? icon.resize({ width: 64 }) : icon.resize({ height: 64 })
      }
    }
    event.sender.startDrag({ file: prepared.files[0]!, files: prepared.files, icon })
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
await registerResources()
session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
session.defaultSession.setPermissionCheckHandler(() => false)
session.defaultSession.on('will-download', event => event.preventDefault())
const devHost = devOrigin ? new URL(devOrigin).host : ''
session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
  const url = new URL(details.url)
  const allowed =
    (url.protocol === 'workbench:' && (url.hostname === 'app' || url.hostname === 'media')) ||
    Boolean(devOrigin && (url.origin === devOrigin || (url.protocol === 'ws:' && url.host === devHost)))
  callback({ cancel: !allowed })
})
session.defaultSession.webRequest.onHeadersReceived((details, callback) => callback({ responseHeaders: {
  ...details.responseHeaders, 'Content-Security-Policy': [contentSecurityPolicy(devOrigin || undefined)], 'X-Content-Type-Options': ['nosniff'],
} }))
registerIPC()
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: '素材工作台', submenu: [{ role: 'about', label: '关于素材工作台' }, { type: 'separator' }, { role: 'hide', label: '隐藏素材工作台' }, { role: 'quit', label: '退出素材工作台' }] },
  { label: '编辑', submenu: [{ role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' }, { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' }, { role: 'selectAll', label: '全选' }] },
  {
    label: '视图',
    submenu: [
      { role: 'reload', label: '重新加载' },
      { role: 'forceReload', label: '强制重新加载' },
      ...(devOrigin ? [{ type: 'separator' as const }, { role: 'toggleDevTools' as const, label: '开发者工具' }] : []),
    ],
  },
  { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'zoom', label: '缩放' }, { role: 'togglefullscreen', label: '全屏' }] },
]))
createWindow()
app.on('activate', () => { if (!window) createWindow() })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('before-quit', event => {
  if (quitReady) return
  event.preventDefault()
  importQueue.cancelAll()
  void Promise.all([
    store.flush(),
    rm(dragStagingDir, { recursive: true, force: true }).catch(() => undefined),
  ]).finally(() => { assetStore.close(); quitReady = true; app.quit() })
})

}).catch(error => { console.error('桌面初始化失败', error); app.exit(1) })

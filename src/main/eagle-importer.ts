/**
 * [INPUT]: 只读解析 Eagle `.library` 目录的 metadata.json 与 images/*.info，委托 AssetStore 执行受管写入。
 * [OUTPUT]: 提供 importEagleLibrary 函数，返回迁移统计与最新素材库快照。
 * [POS]: main 的外部库无损迁库模块；绝不修改或移动源 Eagle 目录，严格拒绝符号链接。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { lstat, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { failure, type EagleImportSummary, type Result } from '../shared/contracts'
import { readRegularFileNoFollow } from './fs-safe'
import { formatForExtension } from './image-meta'
import type { AssetStore } from './asset-store'
import { yieldToEventLoop } from './import-queue'

export type EagleImportHooks = {
  signal?: AbortSignal
  onProgress?: (update: {
    processed: number
    total: number
    imported: number
    deduplicated: number
    skipped: number
    currentItem: string
  }) => void
}

const MAX_METADATA_BYTES = 8 * 1024 * 1024

type EagleFolderNode = {
  id?: unknown
  name?: unknown
  children?: unknown
}

type EagleItemMeta = {
  id?: unknown
  name?: unknown
  ext?: unknown
  url?: unknown
  tags?: unknown
  folders?: unknown
  isDeleted?: unknown
}

function parseFolderTree(
  nodes: unknown,
  parentPath: string,
  store: AssetStore,
  folderMap: Map<string, string>,
): number {
  if (!Array.isArray(nodes)) return 0
  let createdCount = 0
  for (const raw of nodes) {
    if (!raw || typeof raw !== 'object') continue
    const node = raw as EagleFolderNode
    const rawId = typeof node.id === 'string' ? node.id.trim() : ''
    const rawName = typeof node.name === 'string' ? node.name.trim() : ''
    if (!rawName) continue
    const fullName = (parentPath ? `${parentPath} / ${rawName}` : rawName).slice(0, 80)
    const { id: localId, created } = store.ensureFolderByName(fullName)
    if (created) createdCount++
    if (rawId) folderMap.set(rawId, localId)
    if (Array.isArray(node.children)) {
      createdCount += parseFolderTree(node.children, fullName, store, folderMap)
    }
  }
  return createdCount
}

function parseSourceLabel(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return 'Eagle 迁库'
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.hostname ? `Eagle 迁库 · ${parsed.hostname}` : 'Eagle 迁库'
  } catch {
    return 'Eagle 迁库'
  }
}

async function resolveOriginalAssetFile(infoDir: string, meta: EagleItemMeta): Promise<{ path: string; ext: string } | null> {
  const name = typeof meta.name === 'string' ? meta.name.trim() : ''
  const ext = typeof meta.ext === 'string' ? meta.ext.trim().replace(/^\./, '').toLowerCase() : ''

  if (name && ext && formatForExtension(ext)) {
    const preferred = join(infoDir, `${name}.${ext}`)
    const stat = await lstat(preferred).catch(() => null)
    if (stat && stat.isFile() && !stat.isSymbolicLink()) {
      return { path: preferred, ext }
    }
  }

  let entries
  try {
    entries = await readdir(infoDir, { withFileTypes: true })
  } catch {
    return null
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink() || !entry.isFile()) continue
    if (entry.name === 'metadata.json' || /_thumbnail\.[^.]+$/i.test(entry.name)) continue
    const info = formatForExtension(extname(entry.name))
    if (info) return { path: join(infoDir, entry.name), ext: info.ext }
  }
  return null
}

export async function importEagleLibrary(
  eagleDir: string,
  store: AssetStore,
  hooks?: EagleImportHooks,
): Promise<Result<EagleImportSummary>> {
  const dirStat = await lstat(eagleDir).catch(() => null)
  if (!dirStat || !dirStat.isDirectory() || dirStat.isSymbolicLink()) {
    return failure('INVALID_ARGUMENT', '所选目录不是有效的 Eagle .library 素材库。')
  }

  const imagesDir = join(eagleDir, 'images')
  const imagesStat = await lstat(imagesDir).catch(() => null)
  const rootMetaPath = join(eagleDir, 'metadata.json')
  const rootMetaStat = await lstat(rootMetaPath).catch(() => null)

  if ((!imagesStat || !imagesStat.isDirectory() || imagesStat.isSymbolicLink()) && (!rootMetaStat || !rootMetaStat.isFile())) {
    return failure('INVALID_ARGUMENT', '所选目录不包含 Eagle images 或 metadata.json 结构。')
  }

  const folderMap = new Map<string, string>()
  let foldersCreated = 0

  if (rootMetaStat && rootMetaStat.isFile() && !rootMetaStat.isSymbolicLink()) {
    try {
      const rootMetaBuf = await readRegularFileNoFollow(rootMetaPath, MAX_METADATA_BYTES)
      const parsed = JSON.parse(rootMetaBuf.toString('utf8')) as { folders?: unknown }
      foldersCreated = parseFolderTree(parsed.folders, '', store, folderMap)
    } catch {
      return failure('READ_FAILED', '无法解析 Eagle metadata.json。')
    }
  }

  let imported = 0
  let deduplicated = 0
  let skipped = 0
  let tagsLinked = 0
  let cancelled = false

  if (imagesStat && imagesStat.isDirectory() && !imagesStat.isSymbolicLink()) {
    let entries
    try {
      entries = await readdir(imagesDir, { withFileTypes: true })
    } catch {
      return failure('READ_FAILED', '无法读取 Eagle images 目录。')
    }

    const infoEntries = entries.filter(entry => !entry.isSymbolicLink() && entry.isDirectory() && entry.name.endsWith('.info'))
    const total = infoEntries.length
    let processed = 0
    hooks?.onProgress?.({ processed: 0, total, imported: 0, deduplicated: 0, skipped: 0, currentItem: '' })

    for (const entry of infoEntries) {
      if (hooks?.signal?.aborted) {
        cancelled = true
        break
      }
      const infoDir = join(imagesDir, entry.name)
      const metaPath = join(infoDir, 'metadata.json')
      let meta: EagleItemMeta = {}
      try {
        const metaBuf = await readRegularFileNoFollow(metaPath, 2 * 1024 * 1024)
        const parsed: unknown = JSON.parse(metaBuf.toString('utf8'))
        if (parsed && typeof parsed === 'object') meta = parsed as EagleItemMeta
      } catch {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: entry.name })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      if (meta.isDeleted === true) {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: entry.name })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      const fileHit = await resolveOriginalAssetFile(infoDir, meta)
      if (!fileHit) {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: entry.name })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      const extInfo = formatForExtension(fileHit.ext)
      if (!extInfo) {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: entry.name })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      let fileBuffer: Buffer
      try {
        fileBuffer = await readRegularFileNoFollow(fileHit.path, 128 * 1024 * 1024)
      } catch {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: entry.name })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      const rawName = typeof meta.name === 'string' && meta.name.trim()
        ? meta.name.trim().slice(0, 200)
        : entry.name.replace(/\.info$/i, '')
      const tags = Array.isArray(meta.tags)
        ? meta.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map(t => t.trim().slice(0, 60))
        : []
      const folderIds = Array.isArray(meta.folders)
        ? meta.folders
            .filter((f): f is string => typeof f === 'string')
            .map(fid => folderMap.get(fid))
            .filter((id): id is string => Boolean(id))
        : []

      const outcome = await store.importBufferRecord({
        buffer: fileBuffer,
        info: extInfo,
        name: rawName,
        originalFilename: `${rawName}.${extInfo.ext}`,
        source: parseSourceLabel(meta.url),
        inbox: false,
        folderIds,
        tags,
        dedupeBySha256: true,
      })

      if (outcome.status === 'imported') imported++
      else deduplicated++
      tagsLinked += outcome.tagsLinked
      processed++
      hooks?.onProgress?.({ processed, total, imported, deduplicated, skipped, currentItem: rawName })
      if (processed % 2 === 0) await yieldToEventLoop()
    }
  }

  return {
    ok: true,
    value: {
      imported,
      deduplicated,
      skipped,
      foldersCreated,
      tagsLinked,
      ...(cancelled ? { cancelled: true } : {}),
      library: store.readSnapshot(),
    },
  }
}

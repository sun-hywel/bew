/**
 * [INPUT]: 依赖 node:sqlite、node:fs/promises、fs-safe、library-backup 与 image-meta；可选缩略图/尺寸回调。
 * [OUTPUT]: 提供 AssetStore 类与 MediaInspector 类型，负责 SQLite 读写、受管复制导入、缩略图按需补建及委托灾备。
 * [POS]: main 唯一生产素材存储层；绝不移动或改写用户原路径文件；灾备委托给 library-backup.ts，安全 IO 委托给 fs-safe.ts。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs'
import { lstat, mkdir, readdir, realpath, unlink } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  failure,
  type BackupSummary,
  type BatchAssetsInput,
  type BoardSceneElement,
  type CreateBoardInput,
  type EagleImportSummary,
  type ImportImageDataInput,
  type ImportOptions,
  type ImportSummary,
  type LibraryAsset,
  type LibraryBoard,
  type LibraryFolder,
  type LibrarySnapshot,
  type Purpose,
  type RenameBoardInput,
  type Result,
  type SaveBoardSceneInput,
  type UpdateAssetInput,
} from '../shared/contracts'
import { readRegularFileNoFollow, sha256Hex, writeFileAtomic } from './fs-safe'
import { formatForExtension, parseImageDimensions, type ImageFormatInfo } from './image-meta'
import { createLibraryBackup, LIBRARY_SCHEMA_VERSION, MAX_IMPORT_BYTES, restoreLibraryBackup } from './library-backup'
import { importEagleLibrary as runEagleImport, type EagleImportHooks } from './eagle-importer'
import { yieldToEventLoop } from './import-queue'

export type ImportFilesHooks = {
  signal?: AbortSignal
  onProgress?: (update: { processed: number; total: number; imported: number; skipped: number; currentItem: string }) => void
}

export type MediaInspector = {
  inspect?: (buffer: Buffer) => { width: number; height: number } | null
  thumbnail?: (buffer: Buffer, maxEdge: number) => Buffer | null
}

export type ImportBufferInput = {
  buffer: Buffer
  info: ImageFormatInfo
  name: string
  originalFilename: string
  source: string
  inbox: boolean
  folderIds?: string[]
  tags?: string[]
  dedupeBySha256?: boolean
}

export async function collectImagePaths(
  rawPaths: string[],
  maxFiles = 5000,
  maxDepth = 6,
  signal?: AbortSignal,
): Promise<{ files: string[]; skipped: number; cancelled?: boolean }> {
  const files: string[] = []
  let skipped = 0
  let visited = 0

  async function walk(targetPath: string, depth: number): Promise<void> {
    if (signal?.aborted || files.length >= maxFiles) return
    visited++
    if (visited % 64 === 0) await yieldToEventLoop()
    if (signal?.aborted) return
    let stat
    try {
      stat = await lstat(targetPath)
    } catch {
      skipped++
      return
    }
    if (stat.isSymbolicLink()) {
      skipped++
      return
    }
    if (stat.isFile()) {
      if (formatForExtension(extname(targetPath))) files.push(targetPath)
      else skipped++
      return
    }
    if (!stat.isDirectory() || depth >= maxDepth) {
      skipped++
      return
    }
    let entries
    try {
      entries = await readdir(targetPath, { withFileTypes: true })
    } catch {
      skipped++
      return
    }
    for (const entry of entries) {
      if (signal?.aborted || files.length >= maxFiles) break
      if (entry.name.startsWith('.')) continue
      if (entry.isSymbolicLink()) { skipped++; continue }
      await walk(join(targetPath, entry.name), depth + 1)
    }
  }

  for (const raw of rawPaths) {
    if (signal?.aborted || files.length >= maxFiles) break
    await walk(raw, 0)
  }
  return { files, skipped, ...(signal?.aborted ? { cancelled: true } : {}) }
}

function sanitizeDragFilename(name: string, fallback: string): string {
  const cleaned = name.replace(/[/\\:*?"<>|\x00-\x1f]/g, '_').trim()
  return cleaned.slice(0, 100) || fallback
}

export class AssetStore {
  readonly dbPath: string
  readonly objectsDir: string
  readonly thumbsDir: string
  private db: DatabaseSync | null = null
  private rootReal: string | null = null
  private readonly ensuredDirs = new Set<string>()

  constructor(readonly rootDir: string, private readonly media: MediaInspector = {}) {
    this.dbPath = join(rootDir, 'library.sqlite')
    this.objectsDir = join(rootDir, 'objects')
    this.thumbsDir = join(rootDir, 'thumbs')
  }

  private async ensureDirCached(dirPath: string): Promise<void> {
    if (this.ensuredDirs.has(dirPath)) return
    await mkdir(dirPath, { recursive: true, mode: 0o700 })
    this.ensuredDirs.add(dirPath)
  }

  async init(): Promise<Result<LibrarySnapshot>> {
    try {
      await mkdir(this.rootDir, { recursive: true, mode: 0o700 })
      await mkdir(this.objectsDir, { recursive: true, mode: 0o700 })
      await mkdir(this.thumbsDir, { recursive: true, mode: 0o700 })
      this.ensuredDirs.clear()
      this.rootReal = await realpath(this.rootDir).catch(() => null)
      const db = new DatabaseSync(this.dbPath)
      db.exec('PRAGMA journal_mode = WAL;')
      db.exec('PRAGMA foreign_keys = ON;')
      db.exec('PRAGMA busy_timeout = 5000;')
      const versionRow = db.prepare('PRAGMA user_version').get() as { user_version: number }
      if (versionRow.user_version > LIBRARY_SCHEMA_VERSION) {
        db.close()
        return failure('UNSUPPORTED_VERSION', '素材库版本高于当前应用支持范围；原库已保留，未做修改。')
      }
      if (versionRow.user_version === 0) {
        this.applySchema(db)
      } else if (versionRow.user_version === 1) {
        this.migrateToV2(db)
      }
      this.db = db
      return { ok: true, value: this.readSnapshot() }
    } catch {
      return failure('READ_FAILED', '无法打开本地素材库数据库，请检查目录权限或磁盘空间。')
    }
  }

  private applySchema(db: DatabaseSync): void {
    db.exec(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        ext TEXT NOT NULL,
        mime TEXT NOT NULL,
        format TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        storage_rel_path TEXT NOT NULL,
        thumb_rel_path TEXT,
        inbox INTEGER NOT NULL DEFAULT 1,
        source TEXT NOT NULL DEFAULT '本地导入',
        original_filename TEXT NOT NULL DEFAULT '',
        rights TEXT NOT NULL DEFAULT 'unknown',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        trashed_at TEXT
      );
      CREATE TABLE IF NOT EXISTS asset_purposes (
        asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        purpose TEXT NOT NULL CHECK (purpose IN ('reference', 'usable')),
        PRIMARY KEY (asset_id, purpose)
      );
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS asset_folders (
        asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
        PRIMARY KEY (asset_id, folder_id)
      );
      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS asset_tags (
        asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (asset_id, tag_id)
      );
      CREATE TABLE IF NOT EXISTS boards (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        engine TEXT NOT NULL DEFAULT 'excalidraw',
        scene_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS board_assets (
        board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        instance_count INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (board_id, asset_id)
      );
      CREATE INDEX IF NOT EXISTS idx_assets_trashed_created ON assets(trashed_at, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_assets_inbox ON assets(inbox);
      CREATE INDEX IF NOT EXISTS idx_assets_sha256 ON assets(sha256);
      CREATE INDEX IF NOT EXISTS idx_asset_folders_folder ON asset_folders(folder_id);
      CREATE INDEX IF NOT EXISTS idx_asset_tags_tag ON asset_tags(tag_id);
      CREATE INDEX IF NOT EXISTS idx_asset_purposes_purpose ON asset_purposes(purpose);
      CREATE INDEX IF NOT EXISTS idx_boards_updated ON boards(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_board_assets_asset ON board_assets(asset_id);
      PRAGMA user_version = ${LIBRARY_SCHEMA_VERSION};
      COMMIT;
    `)
  }

  private migrateToV2(db: DatabaseSync): void {
    db.exec(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS boards (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        engine TEXT NOT NULL DEFAULT 'excalidraw',
        scene_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS board_assets (
        board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        instance_count INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (board_id, asset_id)
      );
      CREATE INDEX IF NOT EXISTS idx_boards_updated ON boards(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_board_assets_asset ON board_assets(asset_id);
      PRAGMA user_version = ${LIBRARY_SCHEMA_VERSION};
      COMMIT;
    `)
  }

  private requireDb(): DatabaseSync {
    if (!this.db) throw new Error('DB_NOT_INITIALIZED')
    return this.db
  }

  close(): void {
    this.rootReal = null
    this.ensuredDirs.clear()
    if (this.db) {
      this.db.close()
      this.db = null
    }
  }

  readSnapshot(): LibrarySnapshot {
    const db = this.requireDb()
    const folderRows = db.prepare('SELECT id, name, created_at, updated_at FROM folders ORDER BY created_at ASC').all() as Array<{
      id: string; name: string; created_at: string; updated_at: string
    }>
    const folders: LibraryFolder[] = folderRows.map(row => ({
      id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at,
    }))

    const purposeRows = db.prepare('SELECT asset_id, purpose FROM asset_purposes ORDER BY purpose ASC').all() as Array<{ asset_id: string; purpose: Purpose }>
    const purposesByAsset = new Map<string, Purpose[]>()
    for (const row of purposeRows) {
      const list = purposesByAsset.get(row.asset_id) ?? []
      list.push(row.purpose)
      purposesByAsset.set(row.asset_id, list)
    }

    const folderLinkRows = db.prepare('SELECT asset_id, folder_id FROM asset_folders').all() as Array<{ asset_id: string; folder_id: string }>
    const foldersByAsset = new Map<string, string[]>()
    for (const row of folderLinkRows) {
      const list = foldersByAsset.get(row.asset_id) ?? []
      list.push(row.folder_id)
      foldersByAsset.set(row.asset_id, list)
    }

    const tagLinkRows = db.prepare('SELECT at.asset_id, t.name FROM asset_tags at JOIN tags t ON t.id = at.tag_id ORDER BY t.name ASC').all() as Array<{ asset_id: string; name: string }>
    const tagsByAsset = new Map<string, string[]>()
    for (const row of tagLinkRows) {
      const list = tagsByAsset.get(row.asset_id) ?? []
      list.push(row.name)
      tagsByAsset.set(row.asset_id, list)
    }

    const assetRows = db.prepare(`
      SELECT id, name, format, byte_size, width, height, storage_rel_path, thumb_rel_path,
             inbox, source, rights, created_at, updated_at, trashed_at
      FROM assets
      ORDER BY created_at DESC, rowid DESC
    `).all() as Array<{
      id: string; name: string; format: string; byte_size: number; width: number; height: number
      storage_rel_path: string; thumb_rel_path: string | null; inbox: number; source: string
      rights: 'unknown'; created_at: string; updated_at: string; trashed_at: string | null
    }>

    const assets: LibraryAsset[] = assetRows.map(row => {
      const image = `workbench://media/${row.storage_rel_path}`
      const thumbnail = row.thumb_rel_path ? `workbench://media/${row.thumb_rel_path}` : image
      return {
        id: row.id,
        name: row.name,
        image,
        thumbnail,
        format: row.format,
        byteSize: row.byte_size,
        width: row.width,
        height: row.height,
        purposes: purposesByAsset.get(row.id) ?? [],
        tags: tagsByAsset.get(row.id) ?? [],
        folders: foldersByAsset.get(row.id) ?? [],
        inbox: row.inbox === 1,
        trashedAt: row.trashed_at,
        source: row.source,
        rights: row.rights,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    })

    const boardRows = db.prepare(`
      SELECT id, name, description, engine, scene_json, created_at, updated_at
      FROM boards
      ORDER BY created_at ASC, rowid ASC
    `).all() as Array<{
      id: string; name: string; description: string; engine: 'excalidraw'
      scene_json: string; created_at: string; updated_at: string
    }>
    const boards: LibraryBoard[] = boardRows.map(row => {
      let elements: BoardSceneElement[] = []
      try {
        const parsed: unknown = JSON.parse(row.scene_json)
        if (Array.isArray(parsed)) elements = parsed as BoardSceneElement[]
      } catch { elements = [] }
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        engine: row.engine === 'excalidraw' ? 'excalidraw' : 'excalidraw',
        elements,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    })

    return { assets, folders, boards, libraryPath: this.rootDir }
  }

  async importBufferRecord(input: ImportBufferInput): Promise<{ status: 'imported' | 'deduplicated'; assetId: string; tagsLinked: number }> {
    const db = this.requireDb()
    const hash = sha256Hex(input.buffer)
    const now = new Date().toISOString()
    const uniqueFolders = [...new Set(input.folderIds ?? [])]
    const uniqueTags = [...new Set((input.tags ?? []).map(t => t.trim().normalize('NFC')).filter(Boolean))]

    if (input.dedupeBySha256) {
      const existing = db.prepare('SELECT id FROM assets WHERE sha256 = ? AND trashed_at IS NULL LIMIT 1').get(hash) as { id: string } | undefined
      if (existing) {
        let tagsLinked = 0
        db.exec('BEGIN;')
        try {
          const checkFolder = db.prepare('SELECT 1 FROM folders WHERE id = ?')
          const linkFolder = db.prepare('INSERT OR IGNORE INTO asset_folders (asset_id, folder_id) VALUES (?, ?)')
          for (const folderId of uniqueFolders) {
            if (checkFolder.get(folderId)) linkFolder.run(existing.id, folderId)
          }
          tagsLinked = this.attachTagsTx(db, existing.id, uniqueTags, now)
          db.exec('COMMIT;')
          return { status: 'deduplicated', assetId: existing.id, tagsLinked }
        } catch (error) {
          db.exec('ROLLBACK;')
          throw error
        }
      }
    }

    const prefix = hash.slice(0, 2)
    const storageRelPath = `objects/${prefix}/${hash}.${input.info.ext}`
    const storageAbsPath = join(this.rootDir, storageRelPath)
    await this.ensureDirCached(join(this.objectsDir, prefix))
    const existingBlob = await lstat(storageAbsPath).catch(() => null)
    if (!existingBlob) await writeFileAtomic(storageAbsPath, input.buffer)

    const dimensions = parseImageDimensions(input.buffer, input.info.ext) ?? this.media.inspect?.(input.buffer) ?? { width: 0, height: 0 }
    let thumbRelPath: string | null = null
    if (input.info.raster && this.media.thumbnail) {
      const candidateRel = `thumbs/${prefix}/${hash}.jpg`
      const candidateAbs = join(this.rootDir, candidateRel)
      const existingThumb = await lstat(candidateAbs).catch(() => null)
      if (existingThumb) {
        thumbRelPath = candidateRel
      } else {
        try {
          const thumbBuffer = this.media.thumbnail(input.buffer, 480)
          if (thumbBuffer && thumbBuffer.length > 0) {
            await this.ensureDirCached(join(this.thumbsDir, prefix))
            await writeFileAtomic(candidateAbs, thumbBuffer)
            thumbRelPath = candidateRel
          }
        } catch {
          thumbRelPath = null
        }
      }
    }

    const assetId = `asset-${randomUUID()}`
    let tagsLinked = 0
    db.exec('BEGIN;')
    try {
      db.prepare(`
        INSERT INTO assets (
          id, name, sha256, ext, mime, format, byte_size, width, height,
          storage_rel_path, thumb_rel_path, inbox, source, original_filename, rights, created_at, updated_at, trashed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unknown', ?, ?, NULL)
      `).run(
        assetId, input.name, hash, input.info.ext, input.info.mime, input.info.format, input.buffer.length,
        dimensions.width, dimensions.height, storageRelPath, thumbRelPath,
        input.inbox ? 1 : 0, input.source, input.originalFilename, now, now,
      )
      const checkFolder = db.prepare('SELECT 1 FROM folders WHERE id = ?')
      const linkFolder = db.prepare('INSERT OR IGNORE INTO asset_folders (asset_id, folder_id) VALUES (?, ?)')
      for (const folderId of uniqueFolders) {
        if (checkFolder.get(folderId)) linkFolder.run(assetId, folderId)
      }
      tagsLinked = this.attachTagsTx(db, assetId, uniqueTags, now)
      db.exec('COMMIT;')
      return { status: 'imported', assetId, tagsLinked }
    } catch (error) {
      db.exec('ROLLBACK;')
      throw error
    }
  }

  private attachTagsTx(db: DatabaseSync, assetId: string, tags: string[], now: string): number {
    if (!tags.length) return 0
    let linked = 0
    const selectTag = db.prepare('SELECT id FROM tags WHERE name = ?')
    const insertTag = db.prepare('INSERT INTO tags (id, name, created_at) VALUES (?, ?, ?)')
    const linkTag = db.prepare('INSERT OR IGNORE INTO asset_tags (asset_id, tag_id) VALUES (?, ?)')
    for (const tagName of tags) {
      const existingTag = selectTag.get(tagName) as { id: string } | undefined
      const tagId = existingTag?.id ?? `tag-${randomUUID()}`
      if (!existingTag) insertTag.run(tagId, tagName, now)
      const result = linkTag.run(assetId, tagId)
      if (result.changes > 0) linked++
    }
    return linked
  }

  ensureFolderByName(name: string): { id: string; created: boolean } {
    const db = this.requireDb()
    const trimmed = name.trim()
    const existing = db.prepare('SELECT id FROM folders WHERE name = ? LIMIT 1').get(trimmed) as { id: string } | undefined
    if (existing) return { id: existing.id, created: false }
    const now = new Date().toISOString()
    const id = `folder-${randomUUID()}`
    db.prepare('INSERT INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, trimmed, now, now)
    return { id, created: true }
  }

  async importFiles(sourcePaths: string[], options: ImportOptions = {}, hooks?: ImportFilesHooks): Promise<Result<ImportSummary>> {
    const db = this.requireDb()
    const inbox = options.inbox ?? true
    let validFolderId: string | null = null
    if (options.folderId) {
      const exists = db.prepare('SELECT id FROM folders WHERE id = ?').get(options.folderId) as { id: string } | undefined
      if (exists) validFolderId = exists.id
    }

    const importedIds: string[] = []
    let skipped = 0
    let processed = 0
    let cancelled = false
    const total = sourcePaths.length
    hooks?.onProgress?.({ processed: 0, total, imported: 0, skipped: 0, currentItem: '' })

    for (const sourcePath of sourcePaths) {
      if (hooks?.signal?.aborted) {
        cancelled = true
        break
      }
      const fileName = basename(sourcePath)
      const info = formatForExtension(extname(sourcePath))
      if (!info) {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported: importedIds.length, skipped, currentItem: fileName })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }
      let buffer: Buffer
      try {
        buffer = await readRegularFileNoFollow(sourcePath, MAX_IMPORT_BYTES)
      } catch {
        skipped++
        processed++
        hooks?.onProgress?.({ processed, total, imported: importedIds.length, skipped, currentItem: fileName })
        if (processed % 2 === 0) await yieldToEventLoop()
        continue
      }

      const stem = basename(sourcePath, extname(sourcePath)).trim() || fileName
      const record = await this.importBufferRecord({
        buffer,
        info,
        name: stem,
        originalFilename: fileName,
        source: `本地导入 · ${fileName}`,
        inbox,
        folderIds: validFolderId ? [validFolderId] : [],
      })
      importedIds.push(record.assetId)
      processed++
      hooks?.onProgress?.({ processed, total, imported: importedIds.length, skipped, currentItem: fileName })
      if (processed % 2 === 0) await yieldToEventLoop()
    }

    const library = this.readSnapshot()
    const importedSet = new Set(importedIds)
    const imported = library.assets.filter(asset => importedSet.has(asset.id))
    return { ok: true, value: { imported, skipped, ...(cancelled ? { cancelled: true } : {}), library } }
  }

  async importImageData(input: ImportImageDataInput): Promise<Result<{ asset: LibraryAsset; library: LibrarySnapshot }>> {
    const db = this.requireDb()
    const match = /^data:image\/([a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(input.dataUrl)
    if (!match) return failure('INVALID_ARGUMENT', '图片数据格式不受支持。')
    const rawSub = match[1]!.toLowerCase()
    const extKey = rawSub === 'jpeg' ? 'jpg' : rawSub === 'svg+xml' ? 'svg' : rawSub
    const info = formatForExtension(extKey)
    if (!info) return failure('INVALID_ARGUMENT', '图片格式不受支持。')
    const buffer = Buffer.from(match[2]!, 'base64')
    if (buffer.length <= 0 || buffer.length > MAX_IMPORT_BYTES) return failure('INVALID_ARGUMENT', '图片体积超出限制。')

    let validFolderId: string | null = null
    if (input.folderId) {
      const exists = db.prepare('SELECT id FROM folders WHERE id = ?').get(input.folderId) as { id: string } | undefined
      if (exists) validFolderId = exists.id
    }

    const now = new Date().toISOString()
    const name = input.name?.trim() || `白板图片 ${now.slice(11, 19).replace(/:/g, '')}`
    const source = input.source?.trim() || '白板粘贴导入'
    const inbox = input.inbox ?? true

    try {
      const record = await this.importBufferRecord({
        buffer,
        info,
        name,
        originalFilename: `${name}.${info.ext}`,
        source,
        inbox,
        folderIds: validFolderId ? [validFolderId] : [],
      })
      const library = this.readSnapshot()
      const asset = library.assets.find(a => a.id === record.assetId)!
      return { ok: true, value: { asset, library } }
    } catch {
      return failure('WRITE_FAILED', '保存白板粘贴图片失败。')
    }
  }

  updateAsset(input: UpdateAssetInput): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const exists = db.prepare('SELECT id FROM assets WHERE id = ?').get(input.id) as { id: string } | undefined
    if (!exists) return failure('INVALID_ARGUMENT', '素材不存在。')
    const now = new Date().toISOString()

    db.exec('BEGIN;')
    try {
      if (input.name !== undefined) {
        db.prepare('UPDATE assets SET name = ?, updated_at = ? WHERE id = ?').run(input.name.trim(), now, input.id)
      }
      if (input.inbox !== undefined) {
        db.prepare('UPDATE assets SET inbox = ?, updated_at = ? WHERE id = ?').run(input.inbox ? 1 : 0, now, input.id)
      }
      if (input.purposes !== undefined) {
        db.prepare('DELETE FROM asset_purposes WHERE asset_id = ?').run(input.id)
        const insertPurpose = db.prepare('INSERT OR IGNORE INTO asset_purposes (asset_id, purpose) VALUES (?, ?)')
        for (const purpose of [...new Set(input.purposes)]) {
          insertPurpose.run(input.id, purpose)
        }
        db.prepare('UPDATE assets SET updated_at = ? WHERE id = ?').run(now, input.id)
      }
      db.exec('COMMIT;')
      return { ok: true, value: this.readSnapshot() }
    } catch {
      db.exec('ROLLBACK;')
      return failure('WRITE_FAILED', '更新素材资料失败。')
    }
  }

  async batchAssets(input: BatchAssetsInput): Promise<Result<LibrarySnapshot>> {
    const db = this.requireDb()
    const ids = [...new Set(input.ids)]
    const now = new Date().toISOString()
    const candidateFilesToClean: Array<{ storageRelPath: string; thumbRelPath: string | null }> = []

    db.exec('BEGIN;')
    try {
      if (input.addTag) {
        const normalized = input.addTag.trim().normalize('NFC')
        const existingTag = db.prepare('SELECT id FROM tags WHERE name = ?').get(normalized) as { id: string } | undefined
        const tagId = existingTag?.id ?? `tag-${randomUUID()}`
        if (!existingTag) db.prepare('INSERT INTO tags (id, name, created_at) VALUES (?, ?, ?)').run(tagId, normalized, now)
        const link = db.prepare('INSERT OR IGNORE INTO asset_tags (asset_id, tag_id) VALUES (?, ?)')
        for (const id of ids) link.run(id, tagId)
      }
      if (input.removeTag) {
        const normalized = input.removeTag.trim().normalize('NFC')
        const existingTag = db.prepare('SELECT id FROM tags WHERE name = ?').get(normalized) as { id: string } | undefined
        if (existingTag) {
          const unlinkStmt = db.prepare('DELETE FROM asset_tags WHERE asset_id = ? AND tag_id = ?')
          for (const id of ids) unlinkStmt.run(id, existingTag.id)
          db.prepare('DELETE FROM tags WHERE id = ? AND NOT EXISTS (SELECT 1 FROM asset_tags WHERE tag_id = ?)').run(existingTag.id, existingTag.id)
        }
      }
      if (input.setFolderId) {
        const folder = db.prepare('SELECT id FROM folders WHERE id = ?').get(input.setFolderId) as { id: string } | undefined
        if (!folder) { db.exec('ROLLBACK;'); return failure('INVALID_ARGUMENT', '目标文件夹不存在。') }
        const clear = db.prepare('DELETE FROM asset_folders WHERE asset_id = ?')
        const insert = db.prepare('INSERT OR IGNORE INTO asset_folders (asset_id, folder_id) VALUES (?, ?)')
        for (const id of ids) { clear.run(id); insert.run(id, folder.id) }
      }
      if (input.addFolderId) {
        const folder = db.prepare('SELECT id FROM folders WHERE id = ?').get(input.addFolderId) as { id: string } | undefined
        if (!folder) { db.exec('ROLLBACK;'); return failure('INVALID_ARGUMENT', '目标文件夹不存在。') }
        const insert = db.prepare('INSERT OR IGNORE INTO asset_folders (asset_id, folder_id) VALUES (?, ?)')
        for (const id of ids) insert.run(id, folder.id)
      }
      if (input.addPurpose) {
        const insert = db.prepare('INSERT OR IGNORE INTO asset_purposes (asset_id, purpose) VALUES (?, ?)')
        for (const id of ids) insert.run(id, input.addPurpose)
      }
      if (input.clearPurposes) {
        const clear = db.prepare('DELETE FROM asset_purposes WHERE asset_id = ?')
        for (const id of ids) clear.run(id)
      }
      if (input.inbox !== undefined) {
        const stmt = db.prepare('UPDATE assets SET inbox = ?, updated_at = ? WHERE id = ?')
        for (const id of ids) stmt.run(input.inbox ? 1 : 0, now, id)
      }
      if (input.trash) {
        const stmt = db.prepare('UPDATE assets SET trashed_at = ?, updated_at = ? WHERE id = ?')
        for (const id of ids) stmt.run(now, now, id)
      }
      if (input.restore) {
        const stmt = db.prepare('UPDATE assets SET trashed_at = NULL, updated_at = ? WHERE id = ?')
        for (const id of ids) stmt.run(now, id)
      }
      if (input.purge) {
        const selectFiles = db.prepare('SELECT storage_rel_path, thumb_rel_path FROM assets WHERE id = ?')
        const deleteAsset = db.prepare('DELETE FROM assets WHERE id = ?')
        for (const id of ids) {
          const row = selectFiles.get(id) as { storage_rel_path: string; thumb_rel_path: string | null } | undefined
          if (row) candidateFilesToClean.push({ storageRelPath: row.storage_rel_path, thumbRelPath: row.thumb_rel_path })
          deleteAsset.run(id)
        }
        db.prepare('DELETE FROM tags WHERE NOT EXISTS (SELECT 1 FROM asset_tags WHERE asset_tags.tag_id = tags.id)').run()
      }
      db.exec('COMMIT;')
    } catch {
      db.exec('ROLLBACK;')
      return failure('WRITE_FAILED', '批量更新素材失败。')
    }

    for (const file of candidateFilesToClean) {
      const stillReferenced = db.prepare('SELECT 1 FROM assets WHERE storage_rel_path = ? LIMIT 1').get(file.storageRelPath)
      if (!stillReferenced) {
        await unlink(join(this.rootDir, file.storageRelPath)).catch(() => undefined)
        if (file.thumbRelPath) await unlink(join(this.rootDir, file.thumbRelPath)).catch(() => undefined)
      }
    }

    return { ok: true, value: this.readSnapshot() }
  }

  createFolder(name: string): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const trimmed = name.trim()
    if (!trimmed) return failure('INVALID_ARGUMENT', '文件夹名称不能为空。')
    const now = new Date().toISOString()
    try {
      db.prepare('INSERT INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(`folder-${randomUUID()}`, trimmed, now, now)
      return { ok: true, value: this.readSnapshot() }
    } catch {
      return failure('WRITE_FAILED', '创建文件夹失败。')
    }
  }

  renameFolder(id: string, name: string): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const trimmed = name.trim()
    if (!trimmed) return failure('INVALID_ARGUMENT', '文件夹名称不能为空。')
    const now = new Date().toISOString()
    const result = db.prepare('UPDATE folders SET name = ?, updated_at = ? WHERE id = ?').run(trimmed, now, id)
    if (!result.changes) return failure('INVALID_ARGUMENT', '文件夹不存在。')
    return { ok: true, value: this.readSnapshot() }
  }

  deleteFolder(id: string): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const result = db.prepare('DELETE FROM folders WHERE id = ?').run(id)
    if (!result.changes) return failure('INVALID_ARGUMENT', '文件夹不存在。')
    return { ok: true, value: this.readSnapshot() }
  }

  createBoard(input: CreateBoardInput = {}): Result<{ board: LibraryBoard; library: LibrarySnapshot }> {
    const db = this.requireDb()
    const count = (db.prepare('SELECT COUNT(*) AS count FROM boards').get() as { count: number }).count
    const name = input.name?.trim() || `未命名画板 ${count + 1}`
    const description = input.description?.trim() ?? ''
    const now = new Date().toISOString()
    const id = `board-${randomUUID()}`
    try {
      db.prepare(`
        INSERT INTO boards (id, name, description, engine, scene_json, created_at, updated_at)
        VALUES (?, ?, ?, 'excalidraw', '[]', ?, ?)
      `).run(id, name, description, now, now)
      const library = this.readSnapshot()
      const board = library.boards.find(b => b.id === id)!
      return { ok: true, value: { board, library } }
    } catch {
      return failure('WRITE_FAILED', '创建画板失败。')
    }
  }

  renameBoard(input: RenameBoardInput): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const trimmed = input.name.trim()
    if (!trimmed) return failure('INVALID_ARGUMENT', '画板名称不能为空。')
    const now = new Date().toISOString()
    const result = input.description !== undefined
      ? db.prepare('UPDATE boards SET name = ?, description = ?, updated_at = ? WHERE id = ?').run(trimmed, input.description, now, input.id)
      : db.prepare('UPDATE boards SET name = ?, updated_at = ? WHERE id = ?').run(trimmed, now, input.id)
    if (!result.changes) return failure('INVALID_ARGUMENT', '画板不存在。')
    return { ok: true, value: this.readSnapshot() }
  }

  deleteBoard(id: string): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const result = db.prepare('DELETE FROM boards WHERE id = ?').run(id)
    if (!result.changes) return failure('INVALID_ARGUMENT', '画板不存在。')
    return { ok: true, value: this.readSnapshot() }
  }

  saveBoardScene(input: SaveBoardSceneInput): Result<LibrarySnapshot> {
    const db = this.requireDb()
    const exists = db.prepare('SELECT id FROM boards WHERE id = ?').get(input.id) as { id: string } | undefined
    if (!exists) return failure('INVALID_ARGUMENT', '画板不存在。')
    const now = new Date().toISOString()
    const sanitized = input.elements.filter(el => el && el.isDeleted !== true)
    const refCounts = new Map<string, number>()
    for (const el of sanitized) {
      if (el.type !== 'image') continue
      const custom = typeof el.customData === 'object' && el.customData !== null ? (el.customData as Record<string, unknown>) : null
      const assetId = typeof custom?.assetId === 'string' ? custom.assetId : typeof el.fileId === 'string' ? el.fileId : null
      if (assetId) refCounts.set(assetId, (refCounts.get(assetId) ?? 0) + 1)
    }
    const serialized = JSON.stringify(sanitized)
    if (Buffer.byteLength(serialized) > 16 * 1024 * 1024) {
      return failure('INVALID_ARGUMENT', '画板场景体积超出限制。')
    }
    db.exec('BEGIN;')
    try {
      db.prepare('UPDATE boards SET scene_json = ?, updated_at = ? WHERE id = ?').run(serialized, now, input.id)
      db.prepare('DELETE FROM board_assets WHERE board_id = ?').run(input.id)
      const checkAsset = db.prepare('SELECT 1 FROM assets WHERE id = ?')
      const insertRef = db.prepare('INSERT OR REPLACE INTO board_assets (board_id, asset_id, instance_count) VALUES (?, ?, ?)')
      for (const [assetId, count] of refCounts) {
        if (checkAsset.get(assetId)) insertRef.run(input.id, assetId, count)
      }
      db.exec('COMMIT;')
      return { ok: true, value: this.readSnapshot() }
    } catch {
      db.exec('ROLLBACK;')
      return failure('WRITE_FAILED', '保存画板内容失败。')
    }
  }

  async resolveMediaFile(relPath: string): Promise<string | null> {
    const target = resolve(this.rootDir, relPath)
    const rootReal = this.rootReal ?? (this.rootReal = await realpath(this.rootDir).catch(() => null))
    const targetReal = await realpath(target).catch(() => null)
    if (!rootReal || !targetReal || !targetReal.startsWith(`${rootReal}/`)) return null
    return targetReal
  }

  async ensureMediaFile(relPath: string): Promise<string | null> {
    const existing = await this.resolveMediaFile(relPath)
    if (existing) return existing
    if (!relPath.startsWith('thumbs/') || !this.db) return null
    const row = this.db.prepare('SELECT storage_rel_path FROM assets WHERE thumb_rel_path = ? LIMIT 1').get(relPath) as { storage_rel_path: string } | undefined
    if (!row) return null
    const originalPath = await this.resolveMediaFile(row.storage_rel_path)
    if (!originalPath) return null
    if (!this.media.thumbnail) return originalPath
    try {
      const bytes = await readRegularFileNoFollow(originalPath, MAX_IMPORT_BYTES)
      const thumbBytes = this.media.thumbnail(bytes, 480)
      if (!thumbBytes || !thumbBytes.length) return originalPath
      const dest = resolve(this.rootDir, relPath)
      await mkdir(join(dest, '..'), { recursive: true, mode: 0o700 })
      await writeFileAtomic(dest, thumbBytes)
      return await this.resolveMediaFile(relPath)
    } catch {
      return originalPath
    }
  }

  prepareNativeDrag(ids: string[], stagingRoot: string): { files: string[]; iconPath: string | null } | null {
    if (!this.db) return null
    const uniqueIds = [...new Set(ids)]
    if (!uniqueIds.length) return null

    let rootReal: string
    try {
      rootReal = realpathSync(this.rootDir)
    } catch {
      return null
    }

    // 清理超过 10 分钟的旧拖放暂存目录
    try {
      const cutoff = Date.now() - 10 * 60 * 1000
      for (const entry of readdirSync(stagingRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const target = join(stagingRoot, entry.name)
        const stat = statSync(target)
        if (stat.mtimeMs < cutoff) rmSync(target, { recursive: true, force: true })
      }
    } catch { /* stagingRoot 尚未建立时忽略 */ }

    const query = this.db.prepare('SELECT id, name, ext, storage_rel_path, thumb_rel_path FROM assets WHERE id = ? AND trashed_at IS NULL')
    const batchDir = join(stagingRoot, randomUUID())
    const files: string[] = []
    const usedNames = new Map<string, number>()
    let iconPath: string | null = null

    for (const id of uniqueIds) {
      const row = query.get(id) as { id: string; name: string; ext: string; storage_rel_path: string; thumb_rel_path: string | null } | undefined
      if (!row) continue
      let sourceAbs: string
      try {
        sourceAbs = realpathSync(resolve(this.rootDir, row.storage_rel_path))
      } catch {
        continue
      }
      if (!sourceAbs.startsWith(`${rootReal}/`)) continue

      if (!files.length) mkdirSync(batchDir, { recursive: true, mode: 0o700 })

      const stem = sanitizeDragFilename(row.name, row.id)
      const count = usedNames.get(`${stem}.${row.ext}`) ?? 0
      usedNames.set(`${stem}.${row.ext}`, count + 1)
      const fileName = count > 0 ? `${stem} (${count + 1}).${row.ext}` : `${stem}.${row.ext}`
      const destAbs = join(batchDir, fileName)
      copyFileSync(sourceAbs, destAbs)
      files.push(destAbs)

      if (!iconPath && row.thumb_rel_path) {
        try {
          const thumbAbs = realpathSync(resolve(this.rootDir, row.thumb_rel_path))
          if (thumbAbs.startsWith(`${rootReal}/`)) iconPath = thumbAbs
        } catch { /* fallback below */ }
      }
      if (!iconPath) iconPath = sourceAbs
    }

    return files.length ? { files, iconPath } : null
  }

  async importEagleLibrary(eagleDir: string, hooks?: EagleImportHooks): Promise<Result<EagleImportSummary>> {
    this.requireDb()
    return runEagleImport(eagleDir, this, hooks)
  }

  async createBackup(destinationParentDir: string): Promise<Result<BackupSummary>> {
    return createLibraryBackup(this.requireDb(), this.rootDir, destinationParentDir)
  }

  async restoreBackup(backupDir: string): Promise<Result<LibrarySnapshot>> {
    return restoreLibraryBackup(this.rootDir, backupDir, {
      close: () => this.close(),
      init: () => this.init(),
      isOpen: () => this.db !== null,
    })
  }
}

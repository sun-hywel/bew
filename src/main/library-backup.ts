/**
 * [INPUT]: 依赖 node:sqlite、node:fs/promises、zod、fs-safe 与 shared/contracts。
 * [OUTPUT]: 提供 createLibraryBackup 与 restoreLibraryBackup 两个一致时点备份/恢复函数。
 * [POS]: main 的素材库灾备子模块；被 AssetStore 委托调用，负责 VACUUM INTO 快照、SHA-256 清单核验与回滚保护。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from 'node:crypto'
import { cp, lstat, mkdir, readFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { failure, type BackupSummary, type LibrarySnapshot, type Result } from '../shared/contracts'
import { readRegularFileNoFollow, sha256Hex, writeFileAtomic } from './fs-safe'

/* ========================================================================== *
 *  备份清单契约与常量
 * ========================================================================== */

export const LIBRARY_SCHEMA_VERSION = 2
export const MAX_IMPORT_BYTES = 100 * 1024 * 1024
const MAX_MANIFEST_BYTES = 16 * 1024 * 1024
const MAX_BACKUP_DB_BYTES = 512 * 1024 * 1024

const backupManifestSchema = z.object({
  formatVersion: z.literal(1),
  schemaVersion: z.union([z.literal(1), z.literal(LIBRARY_SCHEMA_VERSION)]),
  createdAt: z.string(),
  dbSha256: z.string().regex(/^[0-9a-f]{64}$/),
  assetCount: z.number().int().min(0),
  folderCount: z.number().int().min(0),
  boardCount: z.number().int().min(0).optional(),
  files: z.array(z.object({
    relPath: z.string().regex(/^objects\/[0-9a-f]{2}\/[0-9a-f]{64}\.[a-z0-9]+$/),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    byteSize: z.number().int().min(1),
  }).strict()),
}).strict()

function sqlStringLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function timestampSlug(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

/* ========================================================================== *
 *  一致时点备份
 * ========================================================================== */

export async function createLibraryBackup(
  db: DatabaseSync,
  rootDir: string,
  destinationParentDir: string,
): Promise<Result<BackupSummary>> {
  const stagingDir = join(destinationParentDir, `.backup-staging-${randomUUID()}`)
  const finalDir = join(destinationParentDir, `asset-workbench-backup-${timestampSlug()}`)
  try {
    await mkdir(stagingDir, { recursive: true, mode: 0o700 })
    const snapshotDbPath = join(stagingDir, 'library.sqlite')
    db.exec(`VACUUM INTO ${sqlStringLiteral(snapshotDbPath)};`)

    const snapshotDb = new DatabaseSync(snapshotDbPath, { readOnly: true })
    let rows: Array<{ storage_rel_path: string; sha256: string; byte_size: number }>
    let assetCount: number
    let folderCount: number
    let boardCount: number
    try {
      rows = snapshotDb.prepare('SELECT DISTINCT storage_rel_path, sha256, byte_size FROM assets').all() as Array<{
        storage_rel_path: string; sha256: string; byte_size: number
      }>
      assetCount = (snapshotDb.prepare('SELECT COUNT(*) AS count FROM assets').get() as { count: number }).count
      folderCount = (snapshotDb.prepare('SELECT COUNT(*) AS count FROM folders').get() as { count: number }).count
      boardCount = (snapshotDb.prepare('SELECT COUNT(*) AS count FROM boards').get() as { count: number }).count
    } finally {
      snapshotDb.close()
    }

    const files: Array<{ relPath: string; sha256: string; byteSize: number }> = []
    for (const row of rows) {
      const src = join(rootDir, row.storage_rel_path)
      const bytes = await readRegularFileNoFollow(src, MAX_IMPORT_BYTES)
      if (sha256Hex(bytes) !== row.sha256) throw new Error('SOURCE_HASH_MISMATCH')
      const dest = join(stagingDir, row.storage_rel_path)
      await mkdir(join(dest, '..'), { recursive: true, mode: 0o700 })
      await writeFileAtomic(dest, bytes)
      files.push({ relPath: row.storage_rel_path, sha256: row.sha256, byteSize: bytes.length })
    }

    const dbBytes = await readFile(snapshotDbPath)
    const manifest = {
      formatVersion: 1 as const,
      schemaVersion: LIBRARY_SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
      dbSha256: sha256Hex(dbBytes),
      assetCount,
      folderCount,
      boardCount,
      files,
    }
    await writeFileAtomic(join(stagingDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
    await rename(stagingDir, finalDir)
    return { ok: true, value: { backupPath: finalDir, assetCount, fileCount: files.length } }
  } catch {
    await rm(stagingDir, { recursive: true, force: true }).catch(() => undefined)
    return failure('WRITE_FAILED', '创建素材库备份失败，请确认目标目录可写且磁盘空间充足。')
  }
}

/* ========================================================================== *
 *  校验与原子恢复
 * ========================================================================== */

export async function restoreLibraryBackup(
  rootDir: string,
  backupDir: string,
  lifecycle: { close: () => void; init: () => Promise<Result<LibrarySnapshot>>; isOpen: () => boolean },
): Promise<Result<LibrarySnapshot>> {
  const manifestPath = join(backupDir, 'manifest.json')
  const stagingDir = join(rootDir, '..', `.restore-staging-${randomUUID()}`)
  const preRestoreDir = join(rootDir, '..', `library-pre-restore-${timestampSlug()}`)

  try {
    const manifestRaw = await readRegularFileNoFollow(manifestPath, MAX_MANIFEST_BYTES)
    const parsed = backupManifestSchema.safeParse(JSON.parse(manifestRaw.toString('utf8')))
    if (!parsed.success) return failure('INVALID_ARGUMENT', '备份清单格式无效或版本不受支持；当前素材库未受影响。')
    const manifest = parsed.data

    const backupDbPath = join(backupDir, 'library.sqlite')
    const dbBytes = await readRegularFileNoFollow(backupDbPath, MAX_BACKUP_DB_BYTES)
    if (sha256Hex(dbBytes) !== manifest.dbSha256) return failure('READ_FAILED', '备份数据库校验失败（摘要不匹配）；当前素材库未受影响。')

    await mkdir(join(stagingDir, 'objects'), { recursive: true, mode: 0o700 })
    await mkdir(join(stagingDir, 'thumbs'), { recursive: true, mode: 0o700 })
    await writeFileAtomic(join(stagingDir, 'library.sqlite'), dbBytes)

    for (const file of manifest.files) {
      const src = join(backupDir, file.relPath)
      const bytes = await readRegularFileNoFollow(src, MAX_IMPORT_BYTES)
      if (bytes.length !== file.byteSize || sha256Hex(bytes) !== file.sha256) {
        throw new Error('BACKUP_FILE_CORRUPTED')
      }
      const dest = join(stagingDir, file.relPath)
      await mkdir(join(dest, '..'), { recursive: true, mode: 0o700 })
      await writeFileAtomic(dest, bytes)
    }

    const verifyDb = new DatabaseSync(join(stagingDir, 'library.sqlite'), { readOnly: true })
    try {
      const integrity = verifyDb.prepare('PRAGMA integrity_check').get() as { integrity_check: string }
      if (integrity.integrity_check !== 'ok') throw new Error('INTEGRITY_FAILED')
      const referenced = verifyDb.prepare('SELECT DISTINCT storage_rel_path FROM assets').all() as Array<{ storage_rel_path: string }>
      for (const row of referenced) {
        await lstat(join(stagingDir, row.storage_rel_path))
      }
    } finally {
      verifyDb.close()
    }

    lifecycle.close()
    const hadExisting = await lstat(rootDir).then(() => true).catch(() => false)
    if (hadExisting) {
      await cp(rootDir, preRestoreDir, { recursive: true })
      await rm(rootDir, { recursive: true, force: true })
    }
    await rename(stagingDir, rootDir)
    return await lifecycle.init()
  } catch {
    await rm(stagingDir, { recursive: true, force: true }).catch(() => undefined)
    if (!lifecycle.isOpen()) await lifecycle.init().catch(() => undefined)
    return failure('READ_FAILED', '恢复备份失败（文件缺失或校验未通过）；当前素材库已保留。')
  }
}

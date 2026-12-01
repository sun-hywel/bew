/**
 * [INPUT]: 依赖 node:crypto、node:fs 与 node:fs/promises 的底层文件系统能力。
 * [OUTPUT]: 提供 sha256Hex、writeFileAtomic、readRegularFileNoFollow、syncDirectory。
 * [POS]: main 的唯一受控文件 IO 基础模块；AssetStore、library-backup 与 SessionStore 共用，禁止绕过符号链接检查。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, rename, unlink } from 'node:fs/promises'

/* ========================================================================== *
 *  哈希与原子写入
 * ========================================================================== */

export function sha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}

export async function writeFileAtomic(targetPath: string, data: Buffer | string): Promise<void> {
  const tempPath = `${targetPath}.${randomUUID()}.tmp`
  const handle = await open(tempPath, 'wx', 0o600)
  try {
    await handle.writeFile(data)
    await handle.sync()
  } finally {
    await handle.close()
  }
  try {
    await rename(tempPath, targetPath)
  } catch (error) {
    await unlink(tempPath).catch(() => undefined)
    throw error
  }
}

export async function syncDirectory(dirPath: string): Promise<void> {
  const handle = await open(dirPath, constants.O_RDONLY)
  try {
    await handle.sync()
  } finally {
    await handle.close()
  }
}

/* ========================================================================== *
 *  受限常规文件读取（拒绝符号链接与超限文件）
 * ========================================================================== */

export async function readRegularFileNoFollow(filePath: string, maxBytes: number): Promise<Buffer> {
  const stat = await lstat(filePath)
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('NOT_REGULAR_FILE')
  if (stat.size <= 0 || stat.size > maxBytes) throw new Error('INVALID_SIZE')
  const handle = await open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const fdStat = await handle.stat()
    if (!fdStat.isFile() || fdStat.size <= 0 || fdStat.size > maxBytes) throw new Error('INVALID_SIZE')
    return await handle.readFile()
  } finally {
    await handle.close()
  }
}

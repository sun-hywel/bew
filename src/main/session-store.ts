/**
 * [INPUT]: 依赖 node:fs/promises、fs-safe 与 shared/contracts 的版本化工作空间 schema。
 * [OUTPUT]: 提供 SessionStore 类：只读失败保护、单写队列、设置原子替换与 flush。
 * [POS]: main 的工作空间设置持久化；不持有素材、画板内容或用户原件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { lstat, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { failure, workspaceSchema, type Result, type Workspace } from '../shared/contracts'
import { readRegularFileNoFollow, syncDirectory, writeFileAtomic } from './fs-safe'

const MAX_WORKSPACE_BYTES = 64 * 1024

export class SessionStore {
  readonly file: string
  private queue: Promise<unknown> = Promise.resolve()
  private canWrite = false
  constructor(private readonly directory: string) { this.file = join(directory, 'workspace-v1.json') }

  async read(): Promise<Result<Workspace | null>> {
    this.canWrite = false
    try {
      const buffer = await readRegularFileNoFollow(this.file, MAX_WORKSPACE_BYTES)
      const value: unknown = JSON.parse(buffer.toString('utf8'))
      if (typeof value === 'object' && value !== null && 'formatVersion' in value && value.formatVersion !== 1) return failure('UNSUPPORTED_VERSION', '工作空间版本不受支持；未覆盖文件。')
      const parsed = workspaceSchema.safeParse(value)
      if (!parsed.success) return failure('READ_FAILED', '工作空间格式不完整；原文件已保留。')
      this.canWrite = true
      return { ok: true, value: parsed.data }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') { this.canWrite = true; return { ok: true, value: null } }
      return failure('READ_FAILED', '工作空间设置读取失败；可重试或临时浏览。')
    }
  }

  save(value: Workspace): Promise<Result<null>> {
    const parsed = workspaceSchema.safeParse(value)
    if (!parsed.success || Buffer.byteLength(JSON.stringify(value)) > MAX_WORKSPACE_BYTES) return Promise.resolve(failure('INVALID_ARGUMENT', '工作空间参数无效。'))
    const operation = this.queue.then(() => this.write(parsed.data))
    this.queue = operation
    return operation
  }

  private async write(value: Workspace): Promise<Result<null>> {
    if (!this.canWrite) return failure('WRITE_FAILED', '尚未成功读取工作空间，已阻止覆盖。')
    try {
      await mkdir(this.directory, { recursive: true, mode: 0o700 })
      const stat = await lstat(this.file).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error; return null })
      if (stat?.isSymbolicLink() || stat && !stat.isFile()) return failure('WRITE_FAILED', '工作空间文件类型异常，已阻止写入。')
      await writeFileAtomic(this.file, JSON.stringify(value))
      await syncDirectory(this.directory)
      return { ok: true, value: null }
    } catch { return failure('WRITE_FAILED', '工作空间未能保存。请检查磁盘空间或目录权限后重试。') }
  }

  async flush(): Promise<void> { await this.queue }
}

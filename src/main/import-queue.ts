/**
 * [INPUT]: 依赖 node:crypto 与 shared/contracts 的 ImportJobKind、ImportJobPhase、ImportJobProgress 类型。
 * [OUTPUT]: 提供 yieldToEventLoop 与 ImportJobManager，序列化导入/迁库任务、节流上报进度并支持取消。
 * [POS]: main 进程后台导入与迁库队列控制器；防止批量文件 I/O 阻塞窗口事件循环与图片协议响应。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from 'node:crypto'
import type { ImportJobKind, ImportJobPhase, ImportJobProgress } from '../shared/contracts'

export type ImportJobContext = {
  jobId: string
  signal: AbortSignal
  report: (patch: Partial<Omit<ImportJobProgress, 'jobId' | 'kind' | 'label'>>) => void
}

type JobEntry = {
  controller: AbortController
  progress: ImportJobProgress
  lastEmitAt: number
  started: boolean
}

export function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve))
}

export class ImportJobManager {
  private tail: Promise<void> = Promise.resolve()
  private readonly jobs = new Map<string, JobEntry>()

  constructor(private readonly emit: (progress: ImportJobProgress) => void) {}

  enqueue<T>(
    kind: ImportJobKind,
    label: string,
    runner: (ctx: ImportJobContext) => Promise<T>,
    onCancelled?: () => T,
  ): Promise<T> {
    const jobId = `job-${randomUUID()}`
    const controller = new AbortController()
    const entry: JobEntry = {
      controller,
      progress: {
        jobId,
        kind,
        label,
        phase: 'queued',
        total: 0,
        processed: 0,
        imported: 0,
        deduplicated: 0,
        skipped: 0,
        currentItem: '',
      },
      lastEmitAt: 0,
      started: false,
    }
    const hasAhead = this.jobs.size > 0
    this.jobs.set(jobId, entry)
    if (hasAhead) {
      this.emit({ ...entry.progress })
    }

    const execute = async (): Promise<T> => {
      if (controller.signal.aborted) {
        entry.progress = { ...entry.progress, phase: 'cancelled' }
        this.emit({ ...entry.progress })
        this.jobs.delete(jobId)
        if (onCancelled) return onCancelled()
        throw new Error('JOB_CANCELLED')
      }

      entry.started = true
      let lastPhase: ImportJobPhase = entry.progress.phase

      const report = (patch: Partial<Omit<ImportJobProgress, 'jobId' | 'kind' | 'label'>>) => {
        entry.progress = { ...entry.progress, ...patch }
        const now = Date.now()
        const phaseChanged = entry.progress.phase !== lastPhase
        if (phaseChanged || now - entry.lastEmitAt >= 80) {
          lastPhase = entry.progress.phase
          entry.lastEmitAt = now
          this.emit({ ...entry.progress })
        }
      }

      try {
        const result = await runner({ jobId, signal: controller.signal, report })
        const finalPhase: ImportJobPhase = controller.signal.aborted
          ? 'cancelled'
          : entry.progress.phase === 'failed'
            ? 'failed'
            : 'completed'
        entry.progress = { ...entry.progress, phase: finalPhase }
        this.emit({ ...entry.progress })
        return result
      } catch (error) {
        const phase: ImportJobPhase = controller.signal.aborted ? 'cancelled' : 'failed'
        entry.progress = {
          ...entry.progress,
          phase,
          error: phase === 'failed' ? (error instanceof Error ? error.message : '导入任务失败') : undefined,
        }
        this.emit({ ...entry.progress })
        throw error
      } finally {
        this.jobs.delete(jobId)
      }
    }

    const task = this.tail.then(execute, execute)
    this.tail = task.then(() => undefined, () => undefined)
    return task
  }

  cancel(jobId: string): boolean {
    const entry = this.jobs.get(jobId)
    if (!entry) return false
    entry.controller.abort()
    return true
  }

  cancelAll(): void {
    for (const entry of this.jobs.values()) {
      entry.controller.abort()
    }
  }
}

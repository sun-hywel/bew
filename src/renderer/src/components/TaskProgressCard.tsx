/**
 * [INPUT]: 依赖 useWorkbench 的 jobs、cancelJob、dismissJob 与 @cloudflare/kumo 控件。
 * [OUTPUT]: 提供 TaskProgressCard 后台导入/迁库队列悬浮进度卡片，支持实时进度条与取消任务。
 * [POS]: Workspace 底部状态悬浮卡片；不阻断用户的浏览、搜索与筛选交互。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { CircleCheck, CircleX, LoaderCircle, X } from 'lucide-react'
import { Badge, Button } from '@cloudflare/kumo'
import type { ImportJobPhase } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { cn } from '../lib/utils'

const PHASE_LABELS: Record<ImportJobPhase, string> = {
  queued: '排队中',
  scanning: '扫描中',
  running: '处理中',
  completed: '已完成',
  cancelled: '已取消',
  failed: '失败',
}

export function TaskProgressCard() {
  const w = useWorkbench()
  if (!w.jobs.length) return null

  return (
    <div
      className="fixed bottom-4 right-5 z-60 flex w-[min(340px,calc(100vw-32px))] flex-col gap-2"
      aria-live="polite"
      data-testid="task-progress-stack"
    >
      {w.jobs.map(job => {
        const active = job.phase === 'queued' || job.phase === 'scanning' || job.phase === 'running'
        const hasTotal = job.total > 0
        const percent = hasTotal ? Math.min(100, Math.round((job.processed / job.total) * 100)) : 0
        return (
          <div
            key={job.jobId}
            className="flex flex-col gap-2 rounded-xl border border-kumo-line bg-kumo-base/95 p-3 text-xs text-kumo-default shadow-lg backdrop-blur-sm"
            role="status"
            data-testid={`job-card-${job.jobId}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {active ? (
                  <LoaderCircle size={14} className="shrink-0 animate-spin text-kumo-brand" />
                ) : job.phase === 'completed' ? (
                  <CircleCheck size={14} className="shrink-0 text-kumo-success" />
                ) : (
                  <CircleX size={14} className={cn('shrink-0', job.phase === 'failed' ? 'text-kumo-danger' : 'text-kumo-subtle')} />
                )}
                <strong className="truncate font-medium text-kumo-strong">{job.label}</strong>
                <Badge variant={job.phase === 'failed' ? 'destructive' : 'secondary'} className="shrink-0">
                  {PHASE_LABELS[job.phase]}
                </Badge>
              </div>
              {active ? (
                <Button size="xs" variant="ghost" className="h-6 shrink-0 px-2 text-xs" onClick={() => void w.cancelJob(job.jobId)}>
                  取消
                </Button>
              ) : (
                <Button
                  size="xs"
                  variant="ghost"
                  shape="square"
                  className="size-6 shrink-0 p-0"
                  aria-label="关闭任务提示"
                  onClick={() => w.dismissJob(job.jobId)}
                >
                  <X size={13} />
                </Button>
              )}
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-kumo-recessed">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-150',
                  job.phase === 'failed'
                    ? 'bg-kumo-danger'
                    : job.phase === 'completed'
                      ? 'bg-kumo-success'
                      : 'bg-kumo-brand',
                  active && !hasTotal && 'w-1/3 animate-pulse',
                )}
                style={hasTotal || !active ? { width: `${active ? percent : 100}%` } : undefined}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-kumo-subtle">
              <span className="min-w-0 truncate">{job.error || job.currentItem || '准备中…'}</span>
              {hasTotal && (
                <span className="shrink-0 tabular-nums">
                  {job.processed} / {job.total}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

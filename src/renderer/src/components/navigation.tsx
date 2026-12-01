/**
 * [INPUT]: @cloudflare/kumo Button、Lucide 与调用方的选中/折叠/计数状态。
 * [OUTPUT]: NavSection 分组与 NavigationItem 导航行。
 * [POS]: Sidebar 与设计系统示例共用的导航组合；不持有业务路由或数据。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Children, useState, type DragEventHandler, type MouseEventHandler, type ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { Button } from '@cloudflare/kumo'
import { cn } from '../lib/utils'

export function NavSection({
  id,
  label,
  action,
  empty: emptyProp,
  emptyLabel = '暂无内容',
  children,
}: {
  id: string
  label: string
  action?: ReactNode
  empty?: boolean
  emptyLabel?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(true)
  const empty = emptyProp ?? Children.count(children) === 0
  return (
    <section className="mt-3 first:mt-2" aria-label={label}>
      <div className="mb-0.5 flex items-center justify-between gap-1 px-1">
        <Button
          variant="ghost"
          size="xs"
          className="h-6 flex-1 justify-start gap-1 px-1 text-[11px] font-medium text-kumo-subtle hover:text-kumo-default"
          aria-expanded={open}
          aria-controls={`nav-section-${id}`}
          onClick={() => setOpen(value => !value)}
        >
          <ChevronDown size={12} className={cn('transition-transform', !open && '-rotate-90')} />
          <span>{label}</span>
        </Button>
        {action}
      </div>
      <div id={`nav-section-${id}`} className="flex flex-col gap-0.5" hidden={!open}>
        {empty ? <span className="px-2.5 py-1 text-[11px] text-kumo-inactive">{emptyLabel}</span> : children}
      </div>
    </section>
  )
}

export function NavigationItem({
  label,
  icon: Icon,
  current = false,
  count,
  testId,
  other = false,
  dropOver = false,
  dropKey,
  dropContext,
  onClick,
  onAuxClick,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  label: string
  icon: LucideIcon
  current?: boolean
  count?: number
  testId?: string
  other?: boolean
  dropOver?: boolean
  dropKey?: string
  dropContext?: string
  onClick: MouseEventHandler<HTMLButtonElement>
  onAuxClick?: MouseEventHandler<HTMLButtonElement>
  onDragStart?: DragEventHandler<HTMLButtonElement>
  onDragOver?: DragEventHandler<HTMLButtonElement>
  onDragLeave?: DragEventHandler<HTMLButtonElement>
  onDrop?: DragEventHandler<HTMLButtonElement>
}) {
  return (
    <Button
      variant={current ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(
        'nav-item h-8 w-full justify-start gap-2 px-2 text-[13px] font-normal text-kumo-subtle hover:text-kumo-default',
        current && 'is-current font-medium text-kumo-strong',
        dropOver && 'is-drop-over bg-kumo-info-tint text-kumo-strong ring-1 ring-inset ring-kumo-brand',
        onDragStart && 'cursor-grab active:cursor-grabbing',
      )}
      data-testid={testId}
      data-asset-drop-key={dropKey}
      data-asset-drop-label={dropKey ? label : undefined}
      data-asset-drop-context={dropContext}
      aria-current={current ? 'page' : undefined}
      title={onDragStart ? `${label} · 拖到内容两侧分屏或拖到顶部新开标签` : label}
      data-drag-label={label}
      onClick={onClick}
      onAuxClick={onAuxClick}
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <Icon size={15} strokeWidth={1.6} />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {other && <span className="size-1.5 shrink-0 rounded-full bg-kumo-interact" aria-hidden="true" title="另一栏已打开" />}
      {count !== undefined && <span className="text-[11px] tabular-nums text-kumo-subtle">{count}</span>}
    </Button>
  )
}

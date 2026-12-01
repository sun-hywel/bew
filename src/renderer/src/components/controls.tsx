/**
 * [INPUT]: @cloudflare/kumo Button / Tooltip / Empty、Lucide 与 cn。
 * [OUTPUT]: IconButton 与 EmptyState 公共组合控件。
 * [POS]: 业务组件的轻量公共封装；底层原语全部来自 @cloudflare/kumo。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button, Empty, Tooltip } from '@cloudflare/kumo'
import { cn } from '../lib/utils'

export function IconButton({
  label,
  icon: Icon,
  active,
  size = 'sm',
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'icon' | 'shape'> & {
  label: string
  icon: LucideIcon
  active?: boolean
}) {
  return (
    <Tooltip
      content={label}
      side="bottom"
      render={
        <Button
          type="button"
          size={size}
          shape="square"
          variant={active ? 'secondary' : 'ghost'}
          aria-label={label}
          aria-pressed={active}
          data-active={active || undefined}
          className={cn('app-no-drag shrink-0', className)}
          {...props}
        >
          <Icon size={16} strokeWidth={1.6} />
        </Button>
      }
    />
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-[240px] flex-1 items-center justify-center p-8">
      <Empty
        size="sm"
        className="max-w-sm border-none bg-transparent shadow-none ring-0"
        icon={<Icon size={28} strokeWidth={1.3} className="text-kumo-subtle" />}
        title={title}
        description={typeof children === 'string' ? children : undefined}
        contents={
          <div className="flex flex-col items-center gap-3">
            {typeof children !== 'string' && <p className="text-xs leading-relaxed text-kumo-subtle">{children}</p>}
            {action}
          </div>
        }
      />
    </div>
  )
}

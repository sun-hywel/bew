/**
 * [INPUT]: shadcn Button / Tooltip、Lucide 与 cn。
 * [OUTPUT]: IconButton 与 EmptyState。
 * [POS]: 业务组件的公共界面组合；基础控件仍来自 ui。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button } from './ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'
import { cn } from '../lib/utils'
export function IconButton({ label, icon: Icon, active, className, ...props }: Omit<ComponentProps<typeof Button>, 'children'> & { label: string; icon: LucideIcon; active?: boolean }) {
  return <Tooltip><TooltipTrigger render={<Button type="button" size="icon-sm" variant="ghost" aria-label={label} aria-pressed={active} data-active={active || undefined} className={cn('icon-button', className)} {...props}><Icon size={16} strokeWidth={1.6} /></Button>} /><TooltipContent side="bottom">{label}</TooltipContent></Tooltip>
}
export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><Icon size={28} strokeWidth={1.2} /><strong>{title}</strong><p>{children}</p>{action}</div>
}

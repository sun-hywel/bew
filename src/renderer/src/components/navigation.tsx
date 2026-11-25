/**
 * [INPUT]: 设计系统 Button、Lucide 与调用方的选中/折叠/计数状态。
 * [OUTPUT]: NavSection 分组与 NavigationItem 导航行。
 * [POS]: Sidebar 与设计系统示例共用的导航组合；不持有业务路由或数据。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { Children, useState, type ReactNode, type DragEventHandler } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { Button } from './ui/button'

export function NavSection({ id, label, action, empty: emptyProp, emptyLabel = '暂无内容', children }: { id: string; label: string; action?: ReactNode; empty?: boolean; emptyLabel?: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  const empty = emptyProp ?? Children.count(children) === 0
  return <section className="nav-section" aria-label={label}>
    <div className="nav-section-heading"><Button variant="ghost" className="nav-section-toggle" aria-expanded={open} aria-controls={`nav-section-${id}`} onClick={() => setOpen(value => !value)}><ChevronDown size={12} className={open ? '' : 'is-collapsed'} /><span>{label}</span></Button>{action}</div>
    <div id={`nav-section-${id}`} className="nav-section-items" hidden={!open}>{empty ? <span className="nav-empty">{emptyLabel}</span> : children}</div>
  </section>
}

export function NavigationItem({ label, icon: Icon, current = false, count, testId, other = false, onClick, onDragStart }: { label: string; icon: LucideIcon; current?: boolean; count?: number; testId?: string; other?: boolean; onClick: () => void; onDragStart?: DragEventHandler<HTMLButtonElement> }) {
  return <Button variant="ghost" className={`nav-item ${current ? 'is-current' : ''}`} data-testid={testId} aria-current={current ? 'page' : undefined} title={onDragStart ? `${label} · 拖到内容两侧分屏` : label} data-drag-label={label} onClick={onClick} draggable={!!onDragStart} onDragStart={onDragStart}><Icon size={16} strokeWidth={1.6} /><span className="nav-item-label">{label}</span>{other && <span className="other-pane-dot" aria-hidden="true" title="另一栏已打开" />}{count !== undefined && <span className="nav-number">{count}</span>}</Button>
}

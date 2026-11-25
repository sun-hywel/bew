/**
 * [INPUT]: 独立窗格会话、集合标题/计数、视图列表与设计系统控件。
 * [OUTPUT]: PaneToolbar / PaneToolbarFrame 单行资源/视图/搜索筛选/全局属性入口，保留 IME 与页签拖放。
 * [POS]: Pane 的紧凑顶部组合；窄窗搜索按需浮出，不遮挡页签或占用常驻第二行。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Archive, ArrowLeft, Check, ChevronDown, Columns2, Grid2X2, Inbox, Info, LayoutDashboard, List, MoreHorizontal, PanelLeftClose, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import type { PaneId, ViewId } from '../../../shared/contracts'
import { otherPane } from '../../../shared/workspace'
import { useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Tabs, TabsList, TabsTrigger } from './ui/tabs'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'
import { IconButton } from './controls'
import { dragContext } from './Sidebar'

export function PaneToolbarFrame({ pane, title, views, actions }: { pane?: PaneId; title: ReactNode; views?: ReactNode; actions: ReactNode }) {
  return <header className="pane-toolbar" data-testid={pane ? `pane-toolbar-${pane}` : undefined}>{title}{views}<div className="pane-toolbar-actions">{actions}</div></header>
}

const purposeNames = { all: '全部用途', reference: '参考', usable: '可用', unclassified: '未分类' }
export function PaneToolbar({ pane, title, count }: { pane: PaneId; title: string; count: number }) {
  const w = useWorkbench(), c = w.workspace.panes[pane].current
  const active = w.workspace.activePane === pane
  const openInsert = () => w.openOverlay({ kind: 'insert', pane, boardId: c.resourceId! })
  const collection = c.view === 'grid' || c.view === 'list'
  const views: { id: ViewId; label: string; icon: typeof Grid2X2 }[] = c.module === 'workbench' ? c.resourceId ? [{ id: 'canvas', label: '白板', icon: LayoutDashboard }, { id: 'grid', label: '网格', icon: Grid2X2 }, { id: 'list', label: '列表', icon: List }] : [] : [{ id: 'grid', label: '网格', icon: Grid2X2 }, { id: 'list', label: '列表', icon: List }]
  return <PaneToolbarFrame pane={pane} title={
    <div className="pane-title">{c.module === 'workbench' && c.resourceId ? <IconButton label="返回画板列表" icon={ArrowLeft} onClick={() => w.navigatePane(pane, 'workbench', null)} /> : c.module === 'inbox' ? <Inbox size={16} /> : c.module === 'library' ? <Archive size={16} /> : <LayoutDashboard size={16} />}<div className="pane-heading"><h1 title={title}>{title}</h1><span className="pane-subtitle">{count} {c.module === 'workbench' ? c.resourceId ? '项引用' : '个画板' : '项素材'}{c.query || c.purpose !== 'all' ? ' · 已筛选' : ''}</span></div></div>}
    views={views.length > 0 && <Tabs className="pane-view-tabs" value={c.view} onValueChange={value => w.switchView(pane, value as ViewId)}><TabsList aria-label="资源视图">{views.map(({ id, label, icon: Icon }) => <TabsTrigger key={id} value={id} title={label} aria-label={label} data-drag-label={`${title} · ${label}`} draggable onDragStart={event => dragContext(event, { ...c, view: id })}><Icon size={14} /><span className="view-label">{label}</span></TabsTrigger>)}</TabsList></Tabs>}
    actions={<>
      {collection && <><PaneSearch pane={pane} /><DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className={`purpose-filter ${c.purpose !== 'all' ? 'has-filter' : ''}`} aria-label={purposeNames[c.purpose]} title={`用途：${purposeNames[c.purpose]}`}><SlidersHorizontal size={15} /><span className="filter-active-dot" aria-hidden="true" /></Button>} /><DropdownMenuContent align="end"><DropdownMenuLabel>用途筛选</DropdownMenuLabel>{(['all', 'reference', 'usable', 'unclassified'] as const).map(purpose => <DropdownMenuItem key={purpose} onClick={() => w.filter(pane, { purpose })}>{purposeNames[purpose]}{c.purpose === purpose && <Check size={13} />}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></>}
      {c.view === 'canvas' && <Button variant="outline" size="sm" className="toolbar-insert" aria-label="插入" onPointerDown={event => { event.preventDefault(); openInsert() }} onClick={openInsert}><Plus size={14} /><span>插入</span></Button>}
      {active && !w.workspace.split && <IconButton label="打开双栏" icon={Columns2} onClick={w.split} />}
      <IconButton label="属性" icon={Info} active={w.workspace.activePane === pane && w.inspector} aria-expanded={w.inspector} aria-controls="workbench-inspector" onClick={() => { w.focusPane(pane); w.setInspector(true) }} />
      <DropdownMenu><DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label="窗格更多操作"><MoreHorizontal size={16} /></Button>} /><DropdownMenuContent align="end">{w.workspace.split && <DropdownMenuItem onClick={w.split}><PanelLeftClose size={14} />合并窗格</DropdownMenuItem>}{w.workspace.split && <DropdownMenuSeparator />}<DropdownMenuItem disabled={w.width < 648} onClick={() => w.dropNavigation(otherPane(pane), c)}><Columns2 size={14} />在另一栏打开</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuLabel>阶段 1 · 演示工作空间</DropdownMenuLabel><DropdownMenuItem disabled>真实导入 / 备份：阶段 2</DropdownMenuItem><DropdownMenuItem disabled>迁库 / 原生外拖：后续阶段</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    </>} />
}

function PaneSearch({ pane }: { pane: PaneId }) {
  const w = useWorkbench(), c = w.workspace.panes[pane].current
  const [draft, setDraft] = useState(c.query), [open, setOpen] = useState(false)
  const composing = useRef(false), input = useRef<HTMLInputElement>(null), trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => { setDraft(c.query) }, [c.query, c.module, c.resourceId])
  function close() { if (!composing.current) { setOpen(false); trigger.current?.focus() } }
  return <div className={`pane-search ${open ? 'is-open' : ''} ${draft ? 'has-query' : ''}`}>
    <Button ref={trigger} type="button" size="icon-sm" variant="ghost" className={`icon-button pane-search-trigger ${!!draft || open ? 'is-active' : ''}`} aria-label="搜索当前集合" aria-pressed={!!draft || open} aria-expanded={open} aria-controls={`pane-search-${pane}`} title="搜索当前集合" onPointerDown={event => { event.preventDefault(); setOpen(true); requestAnimationFrame(() => input.current?.focus()) }} onClick={() => { setOpen(true); requestAnimationFrame(() => input.current?.focus()) }}><Search size={16} strokeWidth={1.6} /></Button>
    <div className="search-field" id={`pane-search-${pane}`}><Search size={14} /><Input ref={input} aria-label="搜索当前集合" placeholder="搜索素材…" value={draft} onChange={event => { setDraft(event.target.value); if (!composing.current) w.filter(pane, { query: event.target.value }) }} onCompositionStart={() => { composing.current = true; w.composition(true) }} onCompositionEnd={event => { composing.current = false; w.filter(pane, { query: event.currentTarget.value }); w.composition(false) }} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.preventDefault(); event.stopPropagation(); close() } }} />{draft && <IconButton label="清除搜索" icon={X} onClick={() => { setDraft(''); w.filter(pane, { query: '' }); input.current?.focus() }} />}<Button type="button" size="icon-sm" variant="ghost" className="icon-button pane-search-close" aria-label="收起搜索" title="收起搜索" onClick={close}><ChevronDown size={16} strokeWidth={1.6} /></Button></div>
  </div>
}

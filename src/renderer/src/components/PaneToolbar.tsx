/**
 * [INPUT]: 依赖 useWorkbench、shared/workspace、lib/drag、lib/context-display 与 @cloudflare/kumo 控件。
 * [OUTPUT]: 提供 PaneToolbarFrame 与 PaneToolbar 单行资源/视图/搜索筛选/导入/属性入口。
 * [POS]: Pane 的紧凑顶部工具栏；窄窗搜索按需浮出，保留 IME 与页签拖放。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Archive, ArrowLeft, Check, ChevronDown, Columns2, Grid2X2, ImagePlus, Inbox, Info, LayoutDashboard, List, MoreHorizontal, PanelLeftClose, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { Button, DropdownMenu, Input, Tabs } from '@cloudflare/kumo'
import type { PaneId, ViewId } from '../../../shared/contracts'
import { MIN_SPLIT_WIDTH, otherPane } from '../../../shared/workspace'
import { useWorkbench } from '../hooks/useWorkbench'
import { dragContext } from '../lib/drag'
import { PURPOSE_SHORT_LABELS } from '../lib/context-display'
import { cn } from '../lib/utils'
import { IconButton } from './controls'

export function PaneToolbarFrame({
  pane,
  title,
  views,
  actions,
}: {
  pane?: PaneId
  title: ReactNode
  views?: ReactNode
  actions: ReactNode
}) {
  return (
    <header
      className="pane-toolbar relative z-10 grid h-12 min-h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-kumo-line bg-kumo-base px-4 @[480px]:gap-4 @[480px]:px-5"
      data-testid={pane ? `pane-toolbar-${pane}` : undefined}
    >
      {title}
      {views ?? <div />}
      <div className="flex min-w-0 items-center justify-end gap-1">{actions}</div>
    </header>
  )
}

export function PaneToolbar({ pane, title, count }: { pane: PaneId; title: string; count: number }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const active = w.workspace.activePane === pane
  const openInsert = () => w.openOverlay({ kind: 'insert', pane, boardId: c.resourceId! })
  const collection = c.view === 'grid' || c.view === 'list'
  const views: { id: ViewId; label: string; icon: typeof Grid2X2 }[] =
    c.module === 'workbench'
      ? c.resourceId
        ? [
            { id: 'canvas', label: '白板', icon: LayoutDashboard },
            { id: 'grid', label: '网格', icon: Grid2X2 },
            { id: 'list', label: '列表', icon: List },
          ]
        : []
      : [
          { id: 'grid', label: '网格', icon: Grid2X2 },
          { id: 'list', label: '列表', icon: List },
        ]

  return (
    <PaneToolbarFrame
      pane={pane}
      title={
        <div className="flex min-w-0 items-center gap-2">
          {c.module === 'workbench' && c.resourceId ? (
            <IconButton label="返回画板列表" icon={ArrowLeft} onClick={() => w.navigatePane(pane, 'workbench', null)} />
          ) : c.module === 'inbox' ? (
            <Inbox size={16} className="hidden text-kumo-subtle @[400px]:block" />
          ) : c.module === 'trash' ? (
            <Trash2 size={16} className="hidden text-kumo-subtle @[400px]:block" />
          ) : c.module === 'library' ? (
            <Archive size={16} className="hidden text-kumo-subtle @[400px]:block" />
          ) : (
            <LayoutDashboard size={16} className="hidden text-kumo-subtle @[400px]:block" />
          )}
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-[13px] font-medium leading-tight text-kumo-strong" title={title}>{title}</h1>
            <span className="truncate text-[11px] tabular-nums leading-tight text-kumo-subtle">
              {count} {c.module === 'workbench' ? (c.resourceId ? '项引用' : '个画板') : '项素材'}
              {c.query || c.purpose !== 'all' ? ' · 已筛选' : ''}
            </span>
          </div>
        </div>
      }
      views={
        views.length > 0 && (
          <Tabs
            variant="segmented"
            size="sm"
            activateOnFocus
            value={c.view}
            onValueChange={value => w.switchView(pane, value as ViewId)}
            tabs={views.map(({ id, label, icon: Icon }) => ({
              value: id,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <Icon size={13} />
                  <span className="hidden @[520px]:inline">{label}</span>
                </span>
              ),
              render: props => (
                <button
                  {...props}
                  title={label}
                  aria-label={label}
                  data-drag-label={`${title} · ${label}`}
                  draggable
                  onDragStart={event => dragContext(event, { ...c, view: id })}
                />
              ),
            }))}
          />
        )
      }
      actions={
        <>
          {collection && (
            <>
              <PaneSearch pane={pane} />
              <DropdownMenu>
                <DropdownMenu.Trigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      shape="square"
                      className={cn('relative shrink-0', c.purpose !== 'all' && 'text-kumo-brand')}
                      aria-label={PURPOSE_SHORT_LABELS[c.purpose]}
                      title={`用途：${PURPOSE_SHORT_LABELS[c.purpose]}`}
                    >
                      <SlidersHorizontal size={15} />
                      {c.purpose !== 'all' && (
                        <span className="absolute right-1 top-1 size-1.5 rounded-full bg-kumo-brand" aria-hidden="true" />
                      )}
                    </Button>
                  }
                />
                <DropdownMenu.Content align="end">
                  <DropdownMenu.Group>
                    <DropdownMenu.Label>用途筛选</DropdownMenu.Label>
                    {(['all', 'reference', 'usable', 'unclassified'] as const).map(purpose => (
                      <DropdownMenu.Item key={purpose} onClick={() => w.filter(pane, { purpose })}>
                        <span className="flex-1">{PURPOSE_SHORT_LABELS[purpose]}</span>
                        {c.purpose === purpose && <Check size={13} className="ml-2 text-kumo-brand" />}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Group>
                </DropdownMenu.Content>
              </DropdownMenu>
            </>
          )}
          {collection && c.module !== 'workbench' && c.module !== 'trash' && w.persistentLibrary && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
              aria-label="导入图片"
              onClick={() => void w.importAssets({ folderId: c.module === 'library' ? c.resourceId : null, inbox: true })}
            >
              <ImagePlus size={14} />
              <span className="hidden @[560px]:inline">导入</span>
            </Button>
          )}
          {c.view === 'canvas' && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
              aria-label="插入"
              onPointerDown={event => { event.preventDefault(); openInsert() }}
              onClick={openInsert}
            >
              <Plus size={14} />
              <span className="hidden @[560px]:inline">插入</span>
            </Button>
          )}
          {active && !w.workspace.split && <IconButton label="打开双栏" icon={Columns2} onClick={w.split} />}
          <IconButton
            label="属性"
            icon={Info}
            active={w.workspace.activePane === pane && w.inspector}
            aria-expanded={w.inspector}
            aria-controls="workbench-inspector"
            onClick={() => { w.focusPane(pane); w.setInspector(true) }}
          />
          <DropdownMenu>
            <DropdownMenu.Trigger
              render={
                <Button size="sm" shape="square" variant="ghost" aria-label="窗格更多操作">
                  <MoreHorizontal size={16} />
                </Button>
              }
            />
            <DropdownMenu.Content align="end">
              {w.workspace.split && (
                <>
                  <DropdownMenu.Item onClick={w.split}>
                    <PanelLeftClose size={14} className="mr-1.5" />合并窗格
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator />
                </>
              )}
              <DropdownMenu.Item disabled={w.width < MIN_SPLIT_WIDTH} onClick={() => w.dropNavigation(otherPane(pane), c)}>
                <Columns2 size={14} className="mr-1.5" />在另一栏打开
              </DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Group>
                <DropdownMenu.Label>
                  {w.persistentLibrary ? '阶段 3 · 本地库与 Excalidraw 白板' : '阶段 1 · 演示工作空间'}
                </DropdownMenu.Label>
                <DropdownMenu.Item disabled>Eagle 迁库 / 原生外拖：阶段 4</DropdownMenu.Item>
                <DropdownMenu.Item disabled>打包 / 签名公证：阶段 5</DropdownMenu.Item>
              </DropdownMenu.Group>
            </DropdownMenu.Content>
          </DropdownMenu>
        </>
      }
    />
  )
}

function PaneSearch({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const [draft, setDraft] = useState(c.query)
  const [open, setOpen] = useState(false)
  const composing = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => { setDraft(c.query) }, [c.query, c.module, c.resourceId])

  function close() {
    if (!composing.current) {
      setOpen(false)
      trigger.current?.focus()
    }
  }

  return (
    <div className="relative flex items-center">
      <Button
        ref={trigger}
        type="button"
        size="sm"
        shape="square"
        variant={draft || open ? 'secondary' : 'ghost'}
        className="shrink-0 @[640px]:hidden"
        aria-label="搜索当前集合"
        aria-pressed={!!draft || open}
        aria-expanded={open}
        aria-controls={`pane-search-${pane}`}
        title="搜索当前集合"
        onPointerDown={event => {
          event.preventDefault()
          setOpen(true)
          requestAnimationFrame(() => input.current?.focus())
        }}
        onClick={() => {
          setOpen(true)
          requestAnimationFrame(() => input.current?.focus())
        }}
      >
        <Search size={15} strokeWidth={1.6} />
      </Button>

      <div
        id={`pane-search-${pane}`}
        className={cn(
          'items-center gap-1.5 rounded-md border border-kumo-line bg-kumo-base px-2 focus-within:border-kumo-brand focus-within:ring-2 focus-within:ring-kumo-focus/30',
          open
            ? 'fixed right-3 top-[92px] z-30 flex h-9 w-[min(320px,calc(100vw-24px))] shadow-lg @[640px]:static @[640px]:h-8 @[640px]:w-44 @[640px]:shadow-none'
            : 'hidden @[640px]:flex @[640px]:h-8 @[640px]:w-44',
        )}
      >
        <Search size={14} className="shrink-0 text-kumo-subtle" />
        <Input
          ref={input}
          size="xs"
          className="h-7 w-full min-w-0 border-0 bg-transparent px-0 shadow-none ring-0 focus:ring-0 focus-visible:ring-0"
          aria-label="搜索当前集合"
          placeholder="搜索素材…"
          value={draft}
          onChange={event => {
            setDraft(event.target.value)
            if (!composing.current) w.filter(pane, { query: event.target.value })
          }}
          onCompositionStart={() => { composing.current = true; w.composition(true) }}
          onCompositionEnd={event => {
            composing.current = false
            w.filter(pane, { query: event.currentTarget.value })
            w.composition(false)
          }}
          onKeyDown={event => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              event.stopPropagation()
              close()
            }
          }}
        />
        {draft && (
          <IconButton
            label="清除搜索"
            icon={X}
            size="xs"
            onClick={() => {
              setDraft('')
              w.filter(pane, { query: '' })
              input.current?.focus()
            }}
          />
        )}
        <Button
          type="button"
          size="xs"
          shape="square"
          variant="ghost"
          className="@[640px]:hidden"
          aria-label="收起搜索"
          title="收起搜索"
          onClick={close}
        >
          <ChevronDown size={15} strokeWidth={1.6} />
        </Button>
      </div>
    </div>
  )
}

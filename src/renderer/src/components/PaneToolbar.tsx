/**
 * [INPUT]: 依赖 useWorkbench、shared/workspace、lib/drag、lib/context-display 与 @cloudflare/kumo 控件（Toolbar / Tabs / DropdownMenu / InputGroup / Tooltip）。
 * [OUTPUT]: 提供 PaneToolbarFrame、PaneToolbar 与统一的右侧 PaneActionToolbar。
 * [POS]: Pane 的单行顶部工具栏；左侧标题弹性截断、中间视图页签不挤压、右侧统一收口为单个 Kumo Toolbar。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Archive, ArrowLeft, Check, ChevronDown, Columns2, FolderInput, Grid2X2, ImagePlus, Inbox, Info, LayoutDashboard, List, ListFilter, MoreHorizontal, PanelLeftClose, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { DropdownMenu, InputGroup, Tabs, Toolbar, Tooltip } from '@cloudflare/kumo'
import type { PaneId, ViewId } from '../../../shared/contracts'
import { countActiveAdvancedFilters, hasActiveFilters } from '../../../shared/demo'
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
      className="pane-toolbar relative z-10 flex h-12 min-h-12 shrink-0 items-center justify-between gap-2 border-b border-kumo-line bg-kumo-base px-4 @[480px]:gap-3 @[480px]:px-5"
      data-testid={pane ? `pane-toolbar-${pane}` : undefined}
    >
      {title}
      {views && <div className="shrink-0">{views}</div>}
      <div className="flex shrink-0 items-center">{actions}</div>
    </header>
  )
}

export function PaneToolbar({ pane, title, count }: { pane: PaneId; title: string; count: number }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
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
        <div className="flex min-w-0 flex-1 items-center gap-2">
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
              {hasActiveFilters(c) ? ' · 已筛选' : ''}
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
                  <span className="hidden @[500px]:inline">{label}</span>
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
      actions={<PaneActionToolbar pane={pane} />}
    />
  )
}

function PaneActionToolbar({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const active = w.workspace.activePane === pane
  const collection = c.view === 'grid' || c.view === 'list'
  const openInsert = () => w.openOverlay({ kind: 'insert', pane, boardId: c.resourceId! })

  const [draft, setDraft] = useState(c.query)
  const [searchOpen, setSearchOpen] = useState(false)
  const composing = useRef(false)
  const inlineInput = useRef<HTMLInputElement>(null)
  const popoverInput = useRef<HTMLInputElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => { setDraft(c.query) }, [c.query, c.module, c.resourceId])

  function closeSearch() {
    if (!composing.current) {
      setSearchOpen(false)
      searchTrigger.current?.focus()
    }
  }

  function handleSearchChange(value: string) {
    setDraft(value)
    if (!composing.current) w.filter(pane, { query: value })
  }

  function clearSearch(target: HTMLInputElement | null) {
    setDraft('')
    w.filter(pane, { query: '' })
    target?.focus()
  }

  return (
    <div className="relative flex items-center">
      <Toolbar size="sm" aria-label="窗格操作工具栏">
        {collection && (
          <>
            <Toolbar.InputGroup className="hidden w-40 @[760px]:flex">
              <InputGroup.Addon>
                <Search size={14} />
              </InputGroup.Addon>
              <InputGroup.Input
                ref={inlineInput}
                aria-label="搜索当前集合"
                placeholder="搜索素材…"
                value={draft}
                onChange={event => handleSearchChange(event.target.value)}
                onCompositionStart={() => { composing.current = true; w.composition(true) }}
                onCompositionEnd={event => {
                  composing.current = false
                  w.filter(pane, { query: event.currentTarget.value })
                  w.composition(false)
                }}
              />
              {draft && (
                <InputGroup.Button
                  variant="ghost"
                  size="xs"
                  tooltip="清除搜索"
                  aria-label="清除搜索"
                  onClick={() => clearSearch(inlineInput.current)}
                >
                  <X size={13} />
                </InputGroup.Button>
              )}
            </Toolbar.InputGroup>

            <Tooltip
              content="搜索当前集合"
              side="bottom"
              render={
                <Toolbar.Button
                  ref={searchTrigger}
                  shape="square"
                  className={cn('@[760px]:hidden', (draft || searchOpen) && 'bg-kumo-tint text-kumo-info')}
                  aria-label="搜索当前集合"
                  aria-pressed={!!draft || searchOpen}
                  aria-expanded={searchOpen}
                  aria-controls={`pane-search-${pane}`}
                  onPointerDown={event => {
                    event.preventDefault()
                    setSearchOpen(true)
                    requestAnimationFrame(() => popoverInput.current?.focus())
                  }}
                  onClick={() => {
                    setSearchOpen(true)
                    requestAnimationFrame(() => popoverInput.current?.focus())
                  }}
                >
                  <Search size={15} strokeWidth={1.6} />
                </Toolbar.Button>
              }
            />

            <DropdownMenu>
              <DropdownMenu.Trigger
                render={
                  <Toolbar.Button
                    shape="square"
                    className={cn('relative', c.purpose !== 'all' && 'text-kumo-info')}
                    aria-label={PURPOSE_SHORT_LABELS[c.purpose]}
                    title={`用途：${PURPOSE_SHORT_LABELS[c.purpose]}`}
                  >
                    <SlidersHorizontal size={15} />
                    {c.purpose !== 'all' && (
                      <span className="absolute right-1 top-1 size-1.5 rounded-full bg-kumo-brand" aria-hidden="true" />
                    )}
                  </Toolbar.Button>
                }
              />
              <DropdownMenu.Content align="end">
                <DropdownMenu.Group>
                  <DropdownMenu.Label>用途筛选</DropdownMenu.Label>
                  {(['all', 'reference', 'usable', 'unclassified'] as const).map(purpose => (
                    <DropdownMenu.Item key={purpose} onClick={() => w.filter(pane, { purpose })}>
                      <span className="flex-1">{PURPOSE_SHORT_LABELS[purpose]}</span>
                      {c.purpose === purpose && <Check size={13} className="ml-2 text-kumo-info" />}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </DropdownMenu>

            {(() => {
              const advancedCount = countActiveAdvancedFilters(c.filters)
              const activeFilterBar = w.filterBarOpen[pane] || advancedCount > 0 || (c.filters?.sortBy ?? 'newest') !== 'newest'
              return (
                <Tooltip
                  content="高级筛选"
                  side="bottom"
                  render={
                    <Toolbar.Button
                      shape="square"
                      className={cn('relative', activeFilterBar && 'bg-kumo-tint text-kumo-info')}
                      aria-label="高级筛选"
                      aria-pressed={activeFilterBar}
                      onClick={() => w.toggleFilterBar(pane)}
                    >
                      <ListFilter size={15} />
                      {advancedCount > 0 && (
                        <span className="absolute right-1 top-1 size-1.5 rounded-full bg-kumo-brand" aria-hidden="true" />
                      )}
                    </Toolbar.Button>
                  }
                />
              )
            })()}
          </>
        )}

        {collection && c.module !== 'workbench' && c.module !== 'trash' && w.persistentLibrary && (
          <Tooltip
            content="导入图片"
            side="bottom"
            render={
              <Toolbar.Button
                aria-label="导入图片"
                className="gap-1.5"
                onClick={() => void w.importAssets({ folderId: c.module === 'library' ? c.resourceId : null, inbox: true })}
              >
                <ImagePlus size={14} />
                <span className="hidden @[600px]:inline">导入</span>
              </Toolbar.Button>
            }
          />
        )}

        {c.view === 'canvas' && (
          <Tooltip
            content="插入素材或便签"
            side="bottom"
            render={
              <Toolbar.Button
                aria-label="插入"
                className="gap-1.5"
                onPointerDown={event => { event.preventDefault(); openInsert() }}
                onClick={openInsert}
              >
                <Plus size={14} />
                <span className="hidden @[560px]:inline">插入</span>
              </Toolbar.Button>
            }
          />
        )}

        {active && !w.workspace.split && (
          <Tooltip
            content="打开双栏"
            side="bottom"
            render={
              <Toolbar.Button shape="square" aria-label="打开双栏" onClick={w.split}>
                <Columns2 size={15} strokeWidth={1.6} />
              </Toolbar.Button>
            }
          />
        )}

        <Tooltip
          content="属性"
          side="bottom"
          render={
            <Toolbar.Button
              shape="square"
              className={cn(w.workspace.activePane === pane && w.inspector && 'bg-kumo-tint text-kumo-strong')}
              aria-label="属性"
              aria-pressed={w.workspace.activePane === pane && w.inspector}
              aria-expanded={w.inspector}
              aria-controls="workbench-inspector"
              onClick={() => { w.focusPane(pane); w.setInspector(true) }}
            >
              <Info size={15} strokeWidth={1.6} />
            </Toolbar.Button>
          }
        />

        <DropdownMenu>
          <DropdownMenu.Trigger
            render={
              <Toolbar.Button shape="square" aria-label="窗格更多操作">
                <MoreHorizontal size={16} />
              </Toolbar.Button>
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
                {w.persistentLibrary ? '阶段 4 · 迁库、外拖与快速入库' : '阶段 1 · 演示工作空间'}
              </DropdownMenu.Label>
              <DropdownMenu.Item disabled={!w.persistentLibrary} onClick={() => void w.importEagleLibrary()}>
                <FolderInput size={14} className="mr-1.5" />从 Eagle 迁库…
              </DropdownMenu.Item>
              <DropdownMenu.Item disabled>打包 / 签名公证：阶段 5</DropdownMenu.Item>
            </DropdownMenu.Group>
          </DropdownMenu.Content>
        </DropdownMenu>
      </Toolbar>

      {collection && searchOpen && (
        <div
          id={`pane-search-${pane}`}
          className="fixed right-3 top-[92px] z-30 flex w-[min(320px,calc(100vw-24px))] rounded-lg bg-kumo-base shadow-lg @[760px]:hidden"
        >
          <InputGroup size="sm" className="w-full">
            <InputGroup.Addon>
              <Search size={14} />
            </InputGroup.Addon>
            <InputGroup.Input
              ref={popoverInput}
              aria-label="搜索当前集合"
              placeholder="搜索素材…"
              value={draft}
              onChange={event => handleSearchChange(event.target.value)}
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
                  closeSearch()
                }
              }}
            />
            {draft && (
              <InputGroup.Button
                variant="ghost"
                size="xs"
                tooltip="清除搜索"
                aria-label="清除搜索"
                onClick={() => clearSearch(popoverInput.current)}
              >
                <X size={14} />
              </InputGroup.Button>
            )}
            <InputGroup.Button
              variant="ghost"
              size="xs"
              tooltip="收起搜索"
              aria-label="收起搜索"
              onClick={closeSearch}
            >
              <ChevronDown size={15} strokeWidth={1.6} />
            </InputGroup.Button>
          </InputGroup>
        </div>
      )}
    </div>
  )
}

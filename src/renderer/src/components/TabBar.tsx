/**
 * [INPUT]: 依赖 useWorkbench、lib/drag、lib/context-display 与 shared/contracts。
 * [OUTPUT]: 提供 TabBar 顶部工作区标签栏（图标、标题、分栏标记、关闭按钮、新建标签与拖入新开标签）。
 * [POS]: 顶部标题栏右侧的工作区标签条；不改变底层持久化数据契约。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState } from 'react'
import { Columns2, Folder, FolderCog, Hash, Inbox, Layers2, LayoutDashboard, LayoutGrid, Plus, Trash2, X, type LucideIcon } from 'lucide-react'
import { contextSchema, type LibraryFolder, type PaneContext } from '../../../shared/contracts'
import type { DemoContent } from '../../../shared/demo'
import { useWorkbench, type WorkspaceTab } from '../hooks/useWorkbench'
import { NAV_DRAG } from '../lib/drag'
import { describeContextTitle } from '../lib/context-display'
import { IconButton } from './controls'

function contextIcon(context: PaneContext): LucideIcon {
  if (context.module === 'workbench') return context.resourceId ? Layers2 : LayoutDashboard
  if (context.module === 'inbox') return Inbox
  if (context.module === 'trash') return Trash2
  if (context.resourceId) return Folder
  if (context.query.startsWith('#')) return Hash
  if (context.purpose !== 'all') return FolderCog
  return LayoutGrid
}

function describeContext(context: PaneContext, boards: DemoContent['boards'], folderList: LibraryFolder[]): { title: string; icon: LucideIcon } {
  return { title: describeContextTitle(context, boards, folderList), icon: contextIcon(context) }
}

function describeTab(tab: WorkspaceTab, boards: DemoContent['boards'], folderList: LibraryFolder[]) {
  const active = describeContext(tab.panes[tab.activePane].current, boards, folderList)
  if (!tab.split) return { ...active, tooltip: active.title }
  const left = describeContext(tab.panes.left.current, boards, folderList)
  const right = describeContext(tab.panes.right.current, boards, folderList)
  return { ...active, tooltip: `${left.title} | ${right.title}` }
}

export function TabBar() {
  const w = useWorkbench()
  const [dropOver, setDropOver] = useState(false)
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  function handleKeyDown(event: React.KeyboardEvent, index: number) {
    const last = w.tabs.length - 1
    let targetIndex: number | null = null
    if (event.key === 'ArrowRight') targetIndex = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft') targetIndex = index === 0 ? last : index - 1
    else if (event.key === 'Home') targetIndex = 0
    else if (event.key === 'End') targetIndex = last
    if (targetIndex === null) return
    event.preventDefault()
    const target = w.tabs[targetIndex]
    if (!target) return
    w.switchTab(target.id)
    tabRefs.current[target.id]?.focus()
  }

  function onDragOver(event: React.DragEvent) {
    if (!event.dataTransfer.types.includes(NAV_DRAG)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDropOver(true)
  }

  function onDragLeave(event: React.DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(false)
  }

  function onDrop(event: React.DragEvent) {
    setDropOver(false)
    const raw = event.dataTransfer.getData(NAV_DRAG)
    if (!raw) return
    event.preventDefault()
    try {
      const parsed = contextSchema.safeParse(JSON.parse(raw))
      if (parsed.success) w.openTab(parsed.data)
    } catch { /* ignore invalid payload */ }
  }

  const canClose = w.tabs.length > 1
  return (
    <div
      className={`tabbar ${dropOver ? 'is-drop-over' : ''}`}
      data-testid="workspace-tabbar"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="tab-strip" role="tablist" aria-label="工作区标签页">
        {w.tabs.map((tab, index) => {
          const isActive = tab.id === w.activeTabId
          const { title, icon: Icon, tooltip } = describeTab(tab, w.content.boards, w.content.folders)
          return (
            <div
              key={tab.id}
              className={`tab-item ${isActive ? 'is-active' : ''} ${canClose ? 'can-close' : ''}`}
              data-testid={`workspace-tab-${index}`}
              onAuxClick={event => { if (event.button === 1 && canClose) { event.preventDefault(); w.closeTab(tab.id) } }}
            >
              <button
                ref={node => { tabRefs.current[tab.id] = node }}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                className="tab-trigger"
                title={tooltip}
                onClick={() => w.switchTab(tab.id)}
                onKeyDown={event => handleKeyDown(event, index)}
              >
                <Icon size={13} strokeWidth={1.7} className="tab-icon" />
                <span className="tab-label">{title}</span>
                {tab.split && <Columns2 size={12} strokeWidth={1.6} className="tab-split-icon" aria-hidden="true" />}
              </button>
              {canClose && (
                <button
                  type="button"
                  className="tab-close"
                  aria-label={`关闭标签页 ${title}`}
                  title="关闭标签页"
                  onClick={event => { event.stopPropagation(); w.closeTab(tab.id) }}
                >
                  <X size={12} strokeWidth={1.75} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <IconButton label="新建标签页" icon={Plus} className="tab-new" onClick={() => w.openTab()} />
    </div>
  )
}

/**
 * [INPUT]: 工作区标签列表、切换/新建/关闭动作、共享演示画板/文件夹与导航拖放载荷。
 * [OUTPUT]: Linear 风格顶部标签栏（图标、标题、分栏标记、关闭按钮、新建标签与拖入新开标签）。
 * [POS]: 顶部标题栏右侧的工作区标签条；不改变底层数据契约。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useRef, useState } from 'react'
import { Columns2, Folder, FolderCog, Hash, Inbox, Layers2, LayoutDashboard, LayoutGrid, Plus, X, type LucideIcon } from 'lucide-react'
import { contextSchema, type PaneContext } from '../../../shared/contracts'
import { folders, type DemoContent } from '../../../shared/demo'
import { useWorkbench, type WorkspaceTab } from '../hooks/useWorkbench'
import { IconButton } from './controls'
import { NAV_DRAG } from './Sidebar'

function describeContext(context: PaneContext, boards: DemoContent['boards']): { title: string; icon: LucideIcon } {
  if (context.module === 'workbench') {
    if (context.resourceId) {
      return { title: boards.find(board => board.id === context.resourceId)?.name ?? '画板', icon: Layers2 }
    }
    return { title: '工作台', icon: LayoutDashboard }
  }
  if (context.module === 'inbox') return { title: '待整理', icon: Inbox }
  if (context.resourceId) {
    return { title: folders.find(folder => folder.id === context.resourceId)?.name ?? '文件夹', icon: Folder }
  }
  if (context.query.startsWith('#')) {
    return { title: `标签 · ${context.query.slice(1)}`, icon: Hash }
  }
  if (context.purpose !== 'all') {
    const labels = { reference: '参考素材', usable: '可用素材', unclassified: '未分类用途' } as const
    return { title: labels[context.purpose], icon: FolderCog }
  }
  return { title: '全部素材', icon: LayoutGrid }
}

function describeTab(tab: WorkspaceTab, boards: DemoContent['boards']) {
  const active = describeContext(tab.panes[tab.activePane].current, boards)
  if (!tab.split) return { ...active, tooltip: active.title }
  const left = describeContext(tab.panes.left.current, boards)
  const right = describeContext(tab.panes.right.current, boards)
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
          const { title, icon: Icon, tooltip } = describeTab(tab, w.content.boards)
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

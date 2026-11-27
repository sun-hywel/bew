/**
 * [INPUT]: 共享素材/画板、独立窗格会话、导航外观选项与设计系统控件。
 * [OUTPUT]: 独立全部/待整理入口及文件夹、工作台、标签分组；统一创建入口与空状态，保留上下文拖放与带标题的原生拖动缩略片。
 * [POS]: 稳定左导航；分组只折叠，条目导航到最后内容窗格，计数来自真实演示结果，真实目录写入仍由后续阶段接入。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useState, type DragEvent } from 'react'
import { ArrowUpRight, Folder, FolderCog, Hash, Inbox, Layers2, LayoutGrid, Plus, Settings2, Shapes, type LucideIcon } from 'lucide-react'
import type { PaneContext } from '../../../shared/contracts'
import { freshContext, navigate, updateContext } from '../../../shared/workspace'
import { folders, visibleAssets } from '../../../shared/demo'
import { canAcceptAssetDrop, useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'
import { IconButton } from './controls'
import { NavSection, NavigationItem } from './navigation'

export const NAV_DRAG = 'application/x-workbench-context'
export const ASSET_DRAG = 'application/x-workbench-assets'
export function parseAssetDrag(event: DragEvent): string[] | null {
  try {
    const raw = event.dataTransfer.getData(ASSET_DRAG)
    if (!raw || raw.length > 16_000) return null
    const ids: unknown = JSON.parse(raw)
    if (!Array.isArray(ids) || !ids.length || ids.length > 128 || ids.some(id => typeof id !== 'string')) return null
    return ids
  } catch { return null }
}
export function dragContext(event: React.DragEvent, context: PaneContext) {
  const source = event.currentTarget as HTMLElement
  const label = source.dataset.dragLabel || source.textContent?.trim() || '所选视图'
  event.dataTransfer.setData(NAV_DRAG, JSON.stringify(context))
  event.dataTransfer.setData('text/plain', label)
  event.dataTransfer.effectAllowed = 'copy'
  const ghost = document.createElement('div')
  ghost.className = 'split-drag-ghost'; ghost.textContent = label
  document.body.append(ghost); event.dataTransfer.setDragImage(ghost, 20, 18)
  requestAnimationFrame(() => ghost.remove())
}


export function Sidebar() {
  const w = useWorkbench(), active = w.workspace.panes[w.workspace.activePane].current
  const [showAllTags, setShowAllTags] = useState(false)
  const [dropKey, setDropKey] = useState<string | null>(null)
  const tags = [...new Set(w.content.assets.flatMap(asset => asset.tags))]
    .map(name => ({ name, count: w.content.assets.filter(asset => asset.tags.includes(name)).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
  const smartFolders = [{ name: '参考素材', purpose: 'reference' }, { name: '可用素材', purpose: 'usable' }, { name: '未分类用途', purpose: 'unclassified' }] as const
  function open(context: PaneContext) {
    w.afterEdit(() => w.setWorkspace(value => {
      const next = navigate(value, value.activePane, context.module, context.resourceId)
      return updateContext(next, value.activePane, { query: context.query, purpose: context.purpose, selected: next.panes[value.activePane].current.query === context.query && next.panes[value.activePane].current.purpose === context.purpose ? next.panes[value.activePane].current.selected : [] })
    }))
  }
  function requestFolder() { w.setNotice('文件夹创建将在真实目录阶段接入；当前演示不写入目录') }
  function item({ label, icon: Icon, context, count, testId, other = false }: { label: string; icon: LucideIcon; context: PaneContext; count?: number; testId?: string; other?: boolean }) {
    const sameResource = active.module === context.module && active.resourceId === context.resourceId
    const current = sameResource && (context.resourceId !== null || context.module !== 'library' ||
      (active.purpose === context.purpose && (context.query.startsWith('#') ? active.query === context.query : !active.query.startsWith('#'))))
    const acceptsDrop = canAcceptAssetDrop(context)
    const itemDropKey = acceptsDrop ? `nav:${context.module}:${context.resourceId ?? ''}:${context.purpose}:${context.query}` : undefined
    const isDropOver = Boolean(itemDropKey && (dropKey === itemDropKey || w.assetTransfer?.targetKey === itemDropKey))
    return <NavigationItem
      key={label}
      label={label}
      icon={Icon}
      current={current}
      count={count}
      testId={testId}
      other={other}
      dropOver={isDropOver}
      dropKey={itemDropKey}
      dropContext={acceptsDrop ? JSON.stringify(context) : undefined}
      onClick={event => { if (event.metaKey || event.ctrlKey) { event.preventDefault(); w.openTab(context) } else open(context) }}
      onAuxClick={event => { if (event.button === 1) { event.preventDefault(); w.openTab(context) } }}
      onDragStart={event => dragContext(event, context)}
      onDragOver={acceptsDrop ? event => {
        if (!event.dataTransfer.types.includes(ASSET_DRAG)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setDropKey(itemDropKey!)
      } : undefined}
      onDragLeave={acceptsDrop ? event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropKey(prev => prev === itemDropKey ? null : prev)
      } : undefined}
      onDrop={acceptsDrop ? event => {
        if (!event.dataTransfer.types.includes(ASSET_DRAG)) return
        event.preventDefault()
        event.stopPropagation()
        setDropKey(null)
        const ids = parseAssetDrag(event)
        if (ids) w.dropAssetsToContext(ids, context)
      } : undefined}
    />
  }
  const smartItems = smartFolders.map(({ name, purpose }) => {
    const context = { ...freshContext('library'), purpose }
    return item({ label: name, icon: FolderCog, context, count: visibleAssets(w.content, context).length })
  })
  return <aside id="workbench-sidebar" className="sidebar" aria-label="主导航">
    <div className="brand"><div className="brand-mark"><Layers2 size={18} strokeWidth={1.5} /></div><div><strong>素材工作台</strong><span>个人素材空间</span></div></div>
    <nav className="sidebar-navigation" aria-label="素材与画板"><div className="nav-shortcuts">
      {item({ label: '全部', icon: LayoutGrid, context: freshContext('library'), count: w.content.assets.length, testId: 'nav-library' })}
      {item({ label: '待整理', icon: Inbox, context: freshContext('inbox'), count: w.content.assets.filter(asset => asset.inbox).length, testId: 'nav-inbox' })}
    </div>
    <NavSection id="folders" label="文件夹" empty={folders.length === 0} emptyLabel="暂无文件夹" action={<IconButton label="新建文件夹" icon={Plus} onClick={requestFolder} className="nav-section-action" />}>
      {folders.map(folder => item({ label: folder.name, icon: Folder, context: freshContext('library', folder.id), count: w.content.assets.filter(asset => asset.folders.includes(folder.id)).length }))}
      {!w.separateSmartFolders && <div className="nav-smart-items">{smartItems}</div>}
    </NavSection>
    {w.separateSmartFolders && <NavSection id="smart-folders" label="智能文件夹" emptyLabel="暂无智能文件夹">{smartItems}</NavSection>}
    <NavSection id="workbench" label="工作台" empty={w.content.boards.length === 0} emptyLabel="暂无工作台" action={<IconButton label="新建演示画板" icon={Plus} onClick={w.newBoard} className="nav-section-action" />}>
      {w.content.boards.length > 0 && item({ label: '全部画板', icon: LayoutGrid, context: freshContext('workbench'), count: w.content.boards.length, testId: 'nav-workbench' })}
      {w.content.boards.map(board => item({ label: board.name, icon: Layers2, context: freshContext('workbench', board.id), other: w.workspace.split && w.workspace.panes[w.workspace.activePane === 'left' ? 'right' : 'left'].current.resourceId === board.id }))}
    </NavSection>
    <NavSection id="tags" label="标签" emptyLabel="暂无标签">
      {(showAllTags ? tags : tags.slice(0, 5)).map(tag => item({ label: tag.name, icon: Hash, context: { ...freshContext('library'), query: `#${tag.name}` }, count: tag.count }))}
      {tags.length > 5 && <Button variant="ghost" className="nav-show-more" onClick={() => setShowAllTags(value => !value)}>{showAllTags ? '收起标签' : `查看全部 ${tags.length} 个标签`}</Button>}
    </NavSection></nav>
    <div className="sidebar-bottom"><Button variant="ghost" className="sidebar-action" onClick={() => w.openOverlay({ kind: 'design' })}><Shapes size={15} /><span>设计系统</span><ArrowUpRight size={13} /></Button><Button variant="ghost" className="sidebar-action" onClick={() => w.openOverlay({ kind: 'settings' })}><Settings2 size={15} /><span>工作空间设置</span></Button><div className="workspace-note"><span className="small-dot" />{w.health ? '演示工作空间' : '网页预览 · 刷新后重置'}<span>素材与板编辑仅本次运行</span></div></div>
  </aside>
}

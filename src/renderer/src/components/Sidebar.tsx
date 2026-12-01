/**
 * [INPUT]: 依赖 useWorkbench、lib/drag、lib/context-display、shared/workspace 与设计系统控件。
 * [OUTPUT]: 提供 Sidebar 左导航组件，包含快捷入口、文件夹增删改、智能文件夹、工作台画板与标签分组。
 * [POS]: 稳定左导航；导航条目作用于当前焦点窗格，支持素材拖放归类与分屏拖出。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { ArrowUpRight, Folder, FolderCog, Hash, Inbox, Layers2, LayoutGrid, MoreHorizontal, Pencil, Plus, Settings2, Shapes, Trash2, type LucideIcon } from 'lucide-react'
import type { PaneContext } from '../../../shared/contracts'
import { freshContext, navigate, updateContext } from '../../../shared/workspace'
import { visibleAssets } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { ASSET_DRAG, canAcceptAssetDrop, dragContext, parseAssetDrag } from '../lib/drag'
import { SMART_FOLDER_ITEMS } from '../lib/context-display'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { IconButton } from './controls'
import { NavSection, NavigationItem } from './navigation'

export function Sidebar() {
  const w = useWorkbench(), active = w.workspace.panes[w.workspace.activePane].current
  const [showAllTags, setShowAllTags] = useState(false)
  const [folderDialog, setFolderDialog] = useState<{ mode: 'create' } | { mode: 'rename'; id: string } | null>(null)
  const [folderName, setFolderName] = useState('')
  const [dropKey, setDropKey] = useState<string | null>(null)
  const activeAssets = w.content.assets.filter(asset => asset.trashedAt === null)
  const trashedCount = w.content.assets.length - activeAssets.length
  const tags = [...new Set(activeAssets.flatMap(asset => asset.tags))]
    .map(name => ({ name, count: activeAssets.filter(asset => asset.tags.includes(name)).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
  function open(context: PaneContext) {
    w.afterEdit(() => w.setWorkspace(value => {
      const next = navigate(value, value.activePane, context.module, context.resourceId)
      return updateContext(next, value.activePane, { query: context.query, purpose: context.purpose, selected: next.panes[value.activePane].current.query === context.query && next.panes[value.activePane].current.purpose === context.purpose ? next.panes[value.activePane].current.selected : [] })
    }))
  }
  function requestFolder() { setFolderName(''); setFolderDialog({ mode: 'create' }) }
  function requestRenameFolder(id: string, currentName: string) { setFolderName(currentName); setFolderDialog({ mode: 'rename', id }) }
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
  const smartItems = SMART_FOLDER_ITEMS.map(({ name, purpose }) => {
    const context = { ...freshContext('library'), purpose }
    return item({ label: name, icon: FolderCog, context, count: visibleAssets(w.content, context).length })
  })
  return <aside id="workbench-sidebar" className="sidebar" aria-label="主导航">
    <div className="brand"><div className="brand-mark"><Layers2 size={18} strokeWidth={1.5} /></div><div><strong>素材工作台</strong><span>个人素材空间</span></div></div>
    <nav className="sidebar-navigation" aria-label="素材与画板"><div className="nav-shortcuts">
      {item({ label: '全部', icon: LayoutGrid, context: freshContext('library'), count: activeAssets.length, testId: 'nav-library' })}
      {item({ label: '待整理', icon: Inbox, context: freshContext('inbox'), count: activeAssets.filter(asset => asset.inbox).length, testId: 'nav-inbox' })}
      {item({ label: '回收站', icon: Trash2, context: freshContext('trash'), count: trashedCount, testId: 'nav-trash' })}
    </div>
    <NavSection id="folders" label="文件夹" empty={w.content.folders.length === 0 && w.separateSmartFolders} emptyLabel="暂无文件夹" action={<IconButton label="新建文件夹" icon={Plus} onClick={requestFolder} className="nav-section-action" />}>
      {w.content.folders.map(folder => <div key={folder.id} className="nav-folder-row">
        {item({ label: folder.name, icon: Folder, context: freshContext('library', folder.id), count: activeAssets.filter(asset => asset.folders.includes(folder.id)).length })}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" className="nav-folder-more" aria-label={`文件夹操作 ${folder.name}`} title="文件夹操作"><MoreHorizontal size={13} /></Button>} />
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => requestRenameFolder(folder.id, folder.name)}><Pencil size={13} />重命名文件夹</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void w.deleteFolder(folder.id)}><Trash2 size={13} />删除文件夹</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>)}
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
    <div className="sidebar-bottom"><Button variant="ghost" className="sidebar-action" onClick={() => w.openOverlay({ kind: 'design' })}><Shapes size={15} /><span>设计系统</span><ArrowUpRight size={13} /></Button><Button variant="ghost" className="sidebar-action" onClick={() => w.openOverlay({ kind: 'settings' })}><Settings2 size={15} /><span>工作空间设置</span></Button><div className="workspace-note"><span className="small-dot" />{w.persistentLibrary ? '本地素材库 · 已持久化' : w.health ? '临时工作空间' : '网页预览 · 刷新后重置'}<span>{w.persistentLibrary ? '素材库持久化 · 画板仍为演示' : '素材与板编辑仅本次运行'}</span></div></div>
    <Dialog open={folderDialog !== null} onOpenChange={(open, details) => { if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return } if (!open) setFolderDialog(null) }}>
      <DialogContent onKeyDown={event => { if (event.nativeEvent.isComposing) event.stopPropagation() }}>
        <DialogHeader><DialogTitle>{folderDialog?.mode === 'rename' ? '重命名文件夹' : '新建文件夹'}</DialogTitle><DialogDescription>{folderDialog?.mode === 'rename' ? '修改逻辑文件夹名称，不影响本机原件。' : '创建逻辑文件夹整理素材，不会移动或修改本机原件。'}</DialogDescription></DialogHeader>
        <form className="batch-tag-form" onSubmit={event => { event.preventDefault(); if (!folderName.trim() || !folderDialog) return; if (folderDialog.mode === 'rename') void w.renameFolder(folderDialog.id, folderName.trim()); else void w.createFolder(folderName.trim()); setFolderDialog(null); setFolderName('') }}>
          <label htmlFor="new-folder-name">文件夹名称</label>
          <Input id="new-folder-name" autoFocus placeholder="例如：品牌参考、材质纹理" value={folderName} onChange={event => setFolderName(event.target.value)} onKeyDown={event => { if (event.nativeEvent.isComposing && event.key === 'Enter') event.preventDefault() }} />
          <DialogFooter><Button type="submit" size="sm" disabled={!folderName.trim()}>{folderDialog?.mode === 'rename' ? '保存名称' : '创建文件夹'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </aside>
}

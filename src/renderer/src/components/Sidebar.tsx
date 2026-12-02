/**
 * [INPUT]: 依赖 useWorkbench、lib/drag、lib/context-display、shared/workspace 与 @cloudflare/kumo 组件。
 * [OUTPUT]: 提供 Sidebar 左导航组件，包含快捷入口、文件夹增删改、智能文件夹、工作台画板与标签分组。
 * [POS]: 稳定左导航；导航条目作用于当前焦点窗格，支持素材拖放归类与分屏拖出。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { ArrowUpRight, Folder, FolderCog, Hash, Inbox, Layers2, LayoutGrid, MoreHorizontal, Pencil, Plus, Settings2, Shapes, Trash2, type LucideIcon } from 'lucide-react'
import { Button, Dialog, DropdownMenu, Input } from '@cloudflare/kumo'
import type { PaneContext } from '../../../shared/contracts'
import { freshContext, navigate, updateContext } from '../../../shared/workspace'
import { visibleAssets } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { ASSET_DRAG, canAcceptAssetDrop, dragContext, parseAssetDrag } from '../lib/drag'
import { SMART_FOLDER_ITEMS } from '../lib/context-display'
import { IconButton } from './controls'
import { NavSection, NavigationItem } from './navigation'

export function Sidebar() {
  const w = useWorkbench()
  const active = w.workspace.panes[w.workspace.activePane].current
  const [showAllTags, setShowAllTags] = useState(false)
  const [folderDialog, setFolderDialog] = useState<{ mode: 'create' } | { mode: 'rename' | 'rename-board'; id: string } | null>(null)
  const [folderName, setFolderName] = useState('')
  const [dropKey, setDropKey] = useState<string | null>(null)
  const activeAssets = w.content.assets.filter(asset => asset.trashedAt === null)
  const trashedCount = w.content.assets.length - activeAssets.length
  const tags = [...new Set(activeAssets.flatMap(asset => asset.tags))]
    .map(name => ({ name, count: activeAssets.filter(asset => asset.tags.includes(name)).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))

  function open(context: PaneContext) {
    w.afterEdit(() =>
      w.setWorkspace(value => {
        const next = navigate(value, value.activePane, context.module, context.resourceId)
        return updateContext(next, value.activePane, {
          query: context.query,
          purpose: context.purpose,
          selected:
            next.panes[value.activePane].current.query === context.query &&
            next.panes[value.activePane].current.purpose === context.purpose
              ? next.panes[value.activePane].current.selected
              : [],
        })
      }),
    )
  }

  function requestFolder() { setFolderName(''); setFolderDialog({ mode: 'create' }) }
  function requestRenameFolder(id: string, currentName: string) { setFolderName(currentName); setFolderDialog({ mode: 'rename', id }) }
  function requestRenameBoard(id: string, currentName: string) { setFolderName(currentName); setFolderDialog({ mode: 'rename-board', id }) }

  function item({ label, icon: Icon, context, count, testId, other = false }: { label: string; icon: LucideIcon; context: PaneContext; count?: number; testId?: string; other?: boolean }) {
    const sameResource = active.module === context.module && active.resourceId === context.resourceId
    const current = sameResource && (
      context.resourceId !== null ||
      context.module !== 'library' ||
      (active.purpose === context.purpose && (context.query.startsWith('#') ? active.query === context.query : !active.query.startsWith('#')))
    )
    const acceptsDrop = canAcceptAssetDrop(context)
    const itemDropKey = acceptsDrop ? `nav:${context.module}:${context.resourceId ?? ''}:${context.purpose}:${context.query}` : undefined
    const isDropOver = Boolean(itemDropKey && (dropKey === itemDropKey || w.assetTransfer?.targetKey === itemDropKey))
    return (
      <NavigationItem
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
        onClick={event => {
          if (event.metaKey || event.ctrlKey) { event.preventDefault(); w.openTab(context) }
          else open(context)
        }}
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
    )
  }

  const smartItems = SMART_FOLDER_ITEMS.map(({ name, purpose }) => {
    const context = { ...freshContext('library'), purpose }
    return item({ label: name, icon: FolderCog, context, count: visibleAssets(w.content, context).length })
  })

  return (
    <aside id="workbench-sidebar" className="flex min-h-0 w-[216px] shrink-0 flex-col pr-2" aria-label="主导航">
      <div className="mb-2 flex items-center gap-2.5 px-1.5 py-1">
        <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-kumo-line bg-kumo-base text-kumo-strong shadow-xs">
          <Layers2 size={17} strokeWidth={1.6} />
        </div>
        <div className="min-w-0">
          <strong className="block truncate text-[13px] font-semibold tracking-tight text-kumo-strong">素材工作台</strong>
          <span className="block truncate text-[11px] text-kumo-subtle">个人素材空间</span>
        </div>
      </div>

      <nav className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-0.5" aria-label="素材与画板">
        <div className="flex flex-col gap-0.5">
          {item({ label: '全部', icon: LayoutGrid, context: freshContext('library'), count: activeAssets.length, testId: 'nav-library' })}
          {item({ label: '待整理', icon: Inbox, context: freshContext('inbox'), count: activeAssets.filter(asset => asset.inbox).length, testId: 'nav-inbox' })}
          {item({ label: '回收站', icon: Trash2, context: freshContext('trash'), count: trashedCount, testId: 'nav-trash' })}
        </div>

        <NavSection
          id="folders"
          label="文件夹"
          empty={w.content.folders.length === 0 && w.separateSmartFolders}
          emptyLabel="暂无文件夹"
          action={<IconButton label="新建文件夹" icon={Plus} size="xs" onClick={requestFolder} />}
        >
          {w.content.folders.map(folder => (
            <div key={folder.id} className="group flex min-w-0 items-center gap-0.5">
              <div className="min-w-0 flex-1">
                {item({ label: folder.name, icon: Folder, context: freshContext('library', folder.id), count: activeAssets.filter(asset => asset.folders.includes(folder.id)).length })}
              </div>
              <DropdownMenu>
                <DropdownMenu.Trigger
                  render={
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      className="size-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`文件夹操作 ${folder.name}`}
                      title="文件夹操作"
                    >
                      <MoreHorizontal size={13} />
                    </Button>
                  }
                />
                <DropdownMenu.Content align="end">
                  <DropdownMenu.Item onClick={() => requestRenameFolder(folder.id, folder.name)}>
                    <Pencil size={13} className="mr-1.5" />重命名文件夹
                  </DropdownMenu.Item>
                  <DropdownMenu.Item variant="danger" onClick={() => void w.deleteFolder(folder.id)}>
                    <Trash2 size={13} className="mr-1.5" />删除文件夹
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
            </div>
          ))}
          {!w.separateSmartFolders && <div className="mt-1 flex flex-col gap-0.5">{smartItems}</div>}
        </NavSection>

        {w.separateSmartFolders && (
          <NavSection id="smart-folders" label="智能文件夹" emptyLabel="暂无智能文件夹">
            {smartItems}
          </NavSection>
        )}

        <NavSection
          id="workbench"
          label="工作台"
          empty={false}
          emptyLabel="暂无工作台"
          action={<IconButton label={w.persistentLibrary ? '新建画板' : '新建演示画板'} icon={Plus} size="xs" onClick={w.newBoard} />}
        >
          {item({ label: '全部画板', icon: LayoutGrid, context: freshContext('workbench'), count: w.content.boards.length, testId: 'nav-workbench' })}
          {w.content.boards.map(board => (
            <div key={board.id} className="group flex min-w-0 items-center gap-0.5">
              <div className="min-w-0 flex-1">
                {item({
                  label: board.name,
                  icon: Layers2,
                  context: freshContext('workbench', board.id),
                  other: w.workspace.split && w.workspace.panes[w.workspace.activePane === 'left' ? 'right' : 'left'].current.resourceId === board.id,
                })}
              </div>
              <DropdownMenu>
                <DropdownMenu.Trigger
                  render={
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      className="size-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`画板操作 ${board.name}`}
                      title="画板操作"
                    >
                      <MoreHorizontal size={13} />
                    </Button>
                  }
                />
                <DropdownMenu.Content align="end">
                  <DropdownMenu.Item onClick={() => requestRenameBoard(board.id, board.name)}>
                    <Pencil size={13} className="mr-1.5" />重命名画板
                  </DropdownMenu.Item>
                  <DropdownMenu.Item variant="danger" onClick={() => void w.deleteBoard(board.id)}>
                    <Trash2 size={13} className="mr-1.5" />删除画板
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
            </div>
          ))}
        </NavSection>

        <NavSection id="tags" label="标签" emptyLabel="暂无标签">
          {(showAllTags ? tags : tags.slice(0, 5)).map(tag =>
            item({ label: tag.name, icon: Hash, context: { ...freshContext('library'), query: `#${tag.name}` }, count: tag.count }),
          )}
          {tags.length > 5 && (
            <Button
              variant="ghost"
              size="xs"
              className="mt-0.5 justify-start px-2 text-xs text-kumo-subtle"
              onClick={() => setShowAllTags(value => !value)}
            >
              {showAllTags ? '收起标签' : `查看全部 ${tags.length} 个标签`}
            </Button>
          )}
        </NavSection>
      </nav>

      <div className="mt-2 flex flex-col gap-0.5 border-t border-kumo-hairline pt-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-full justify-start gap-2 px-2 text-xs text-kumo-subtle hover:text-kumo-default"
          onClick={() => w.openOverlay({ kind: 'design' })}
        >
          <Shapes size={15} />
          <span className="flex-1 text-left">设计系统</span>
          <ArrowUpRight size={13} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-full justify-start gap-2 px-2 text-xs text-kumo-subtle hover:text-kumo-default"
          onClick={() => w.openOverlay({ kind: 'settings' })}
        >
          <Settings2 size={15} />
          <span className="flex-1 text-left">工作空间设置</span>
        </Button>
        <div className="mt-1 rounded-md bg-kumo-recessed/70 px-2.5 py-2 text-[11px] leading-snug text-kumo-subtle">
          <div className="flex items-center gap-1.5 font-medium text-kumo-default">
            <span className="size-1.5 shrink-0 rounded-full bg-kumo-success" />
            <span className="truncate">{w.persistentLibrary ? '本地素材库 · 已持久化' : w.health ? '临时工作空间' : '网页预览 · 刷新后重置'}</span>
          </div>
          <span className="mt-0.5 block text-[10px] text-kumo-subtle">
            {w.persistentLibrary ? '素材库与 Excalidraw 白板均已持久化' : '素材与板编辑仅本次运行'}
          </span>
        </div>
      </div>

      <Dialog.Root
        open={folderDialog !== null}
        onOpenChange={(open, details) => {
          if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return }
          if (!open) setFolderDialog(null)
        }}
      >
        <Dialog className="p-6" size="base">
          <div
            className="flex flex-col gap-4"
            onKeyDown={event => { if (event.nativeEvent.isComposing) event.stopPropagation() }}
          >
            <div className="flex flex-col gap-1">
              <Dialog.Title className="text-base font-semibold text-kumo-strong">
                {folderDialog?.mode === 'rename' ? '重命名文件夹' : folderDialog?.mode === 'rename-board' ? '重命名画板' : '新建文件夹'}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-kumo-subtle">
                {folderDialog?.mode === 'rename-board'
                  ? '修改画板名称，不影响原素材文件。'
                  : folderDialog?.mode === 'rename'
                    ? '修改逻辑文件夹名称，不影响本机原件。'
                    : '创建逻辑文件夹整理素材，不会移动或修改本机原件。'}
              </Dialog.Description>
            </div>
            <form
              className="flex flex-col gap-4"
              onSubmit={event => {
                event.preventDefault()
                if (!folderName.trim() || !folderDialog) return
                if (folderDialog.mode === 'rename') void w.renameFolder(folderDialog.id, folderName.trim())
                else if (folderDialog.mode === 'rename-board') void w.renameBoard(folderDialog.id, folderName.trim())
                else void w.createFolder(folderName.trim())
                setFolderDialog(null)
                setFolderName('')
              }}
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-folder-name" className="text-xs font-medium text-kumo-default">
                  {folderDialog?.mode === 'rename-board' ? '画板名称' : '文件夹名称'}
                </label>
                <Input
                  id="new-folder-name"
                  autoFocus
                  placeholder={folderDialog?.mode === 'rename-board' ? '例如：主页视觉探索' : '例如：品牌参考、材质纹理'}
                  value={folderName}
                  onChange={event => setFolderName(event.target.value)}
                  onKeyDown={event => { if (event.nativeEvent.isComposing && event.key === 'Enter') event.preventDefault() }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setFolderDialog(null)}>取消</Button>
                <Button type="submit" variant="primary" size="sm" disabled={!folderName.trim()}>
                  {folderDialog?.mode === 'rename' || folderDialog?.mode === 'rename-board' ? '保存名称' : '创建文件夹'}
                </Button>
              </div>
            </form>
          </div>
        </Dialog>
      </Dialog.Root>
    </aside>
  )
}

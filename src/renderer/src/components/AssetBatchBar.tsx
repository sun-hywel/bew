/**
 * [INPUT]: 窗格选择、共享演示内容、库整理命令与 @cloudflare/kumo 控件。
 * [OUTPUT]: AssetBatchBar 的批量标签、文件夹移动、板引用、完成整理与退出选择；不承载单图详情。
 * [POS]: AssetView 的选择工具栏；库编辑进入 library 历史，加入画板进入板历史。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { Check, CheckCheck, ExternalLink, FolderInput, Plus, RotateCcw, SquareArrowOutUpRight, Tags, Trash2, X } from 'lucide-react'
import { Button, Dialog, DropdownMenu, Input, Tooltip } from '@cloudflare/kumo'
import type { PaneId } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { IconButton } from './controls'

export function AssetBatchBar({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const [tagOpen, setTagOpen] = useState(false)
  const [tag, setTag] = useState('')

  function sendToBoard(boardId: string) {
    const other = pane === 'left' ? 'right' : 'left'
    const target = w.workspace.split && w.workspace.panes[other].current.resourceId === boardId ? other : pane
    w.addToBoard(target, boardId, c.selected)
  }

  return (
    <div
      className="absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-3 rounded-xl border border-kumo-line bg-kumo-base/95 px-3 py-2 shadow-lg backdrop-blur-sm"
      role="toolbar"
      aria-label="批量整理"
      data-history-domain="library"
    >
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-kumo-strong" aria-live="polite">
        <CheckCheck size={14} className="text-kumo-info" />已选 {c.selected.length} 项
      </span>
      <div className="flex items-center gap-1.5">
        {c.module === 'trash' ? (
          <>
            <Button size="sm" variant="outline" onClick={() => w.restoreSelected(pane)}>
              <RotateCcw size={13} className="mr-1" /><span>恢复</span>
            </Button>
            <Button size="sm" variant="destructive" onClick={() => w.purgeSelected(pane)}>
              <Trash2 size={13} className="mr-1" /><span>彻底删除</span>
            </Button>
          </>
        ) : (
          <>
            <Dialog.Root
              open={tagOpen}
              onOpenChange={(open, details) => {
                if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return }
                setTagOpen(open)
                if (!open) setTag('')
              }}
            >
              <Dialog.Trigger
                render={
                  <Button size="sm" variant="outline" aria-label="批量标签">
                    <Tags size={13} className="mr-1" /><span>标签</span>
                  </Button>
                }
              />
              <Dialog className="p-6" size="base">
                <div className="flex flex-col gap-4" onKeyDown={event => { if (event.nativeEvent.isComposing) event.stopPropagation() }}>
                  <div className="flex flex-col gap-1">
                    <Dialog.Title className="text-base font-semibold text-kumo-strong">添加标签</Dialog.Title>
                    <Dialog.Description className="text-xs text-kumo-subtle">
                      为所选 {c.selected.length} 项添加一个标签，保留已有标签。
                    </Dialog.Description>
                  </div>
                  <form
                    className="flex flex-col gap-4"
                    onSubmit={event => {
                      event.preventDefault()
                      if (!tag.trim()) return
                      w.organizeSelected(pane, { tag: tag.trim() })
                      setTagOpen(false)
                      setTag('')
                    }}
                  >
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`batch-tag-${pane}`} className="text-xs font-medium text-kumo-default">标签名称</label>
                      <Input
                        id={`batch-tag-${pane}`}
                        autoFocus
                        value={tag}
                        onChange={event => setTag(event.target.value)}
                        onKeyDown={event => { if (event.nativeEvent.isComposing && event.key === 'Enter') event.preventDefault() }}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setTagOpen(false)}>取消</Button>
                      <Button type="submit" variant="primary" size="sm" disabled={!tag.trim()}>添加到所选</Button>
                    </div>
                  </form>
                </div>
              </Dialog>
            </Dialog.Root>

            <DropdownMenu>
              <DropdownMenu.Trigger
                render={
                  <Button size="sm" variant="outline" aria-label="移到文件夹" disabled={!w.content.folders.length}>
                    <FolderInput size={13} className="mr-1" /><span>移动</span>
                  </Button>
                }
              />
              <DropdownMenu.Content align="end">
                <DropdownMenu.Group>
                  <DropdownMenu.Label>移到文件夹</DropdownMenu.Label>
                  {w.content.folders.map(folder => (
                    <DropdownMenu.Item key={folder.id} onClick={() => w.organizeSelected(pane, { folderId: folder.id })}>
                      {folder.name}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenu.Trigger
                render={
                  <Button size="sm" variant="outline">
                    <Plus size={13} className="mr-1" /><span>加入画板</span>
                  </Button>
                }
              />
              <DropdownMenu.Content align="end">
                <DropdownMenu.Group>
                  <DropdownMenu.Label>创建演示引用</DropdownMenu.Label>
                  {w.content.boards.map(board => (
                    <DropdownMenu.Item key={board.id} onClick={() => sendToBoard(board.id)}>
                      <span className="flex-1">{board.name}</span>
                      <SquareArrowOutUpRight size={12} className="ml-2 text-kumo-subtle" />
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </DropdownMenu>

            {w.persistentLibrary && (
              <Tooltip
                content="拖到 Figma / Finder 等外部应用（也可 ⌥ + 拖拽图片）"
                side="top"
                render={
                  <Button
                    size="sm"
                    variant="outline"
                    className="cursor-grab active:cursor-grabbing"
                    aria-label="拖出到设计软件"
                    draggable
                    onDragStart={event => {
                      event.preventDefault()
                      w.startNativeDrag(c.selected)
                    }}
                  >
                    <ExternalLink size={13} className="mr-1" /><span>拖出</span>
                  </Button>
                }
              />
            )}

            {c.module === 'inbox' && (
              <Button size="sm" variant="primary" onClick={() => w.completeInbox(pane)}>
                <Check size={13} className="mr-1" />完成整理
              </Button>
            )}

            <Button size="sm" variant="ghost" aria-label="移到回收站" onClick={() => w.trashSelected(pane)}>
              <Trash2 size={13} className="mr-1" /><span>回收站</span>
            </Button>
          </>
        )}
        <IconButton label="取消选择" icon={X} size="xs" onClick={() => w.patchPane(pane, { selected: [] })} />
      </div>
    </div>
  )
}

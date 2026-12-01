/**
 * [INPUT]: 窗格选择、共享演示内容、库整理命令与 Base UI 控件。
 * [OUTPUT]: AssetBatchBar 的批量标签、文件夹移动、板引用、完成整理与退出选择；不承载单图详情。
 * [POS]: AssetView 的选择工具栏；库编辑进入 library 历史，加入画板进入板历史。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { Check, CheckCheck, FolderInput, Plus, RotateCcw, SquareArrowOutUpRight, Tags, Trash2, X } from 'lucide-react'
import type { PaneId } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from './ui/dropdown-menu'
import { IconButton } from './controls'

export function AssetBatchBar({ pane }: { pane: PaneId }) {
  const w = useWorkbench(), c = w.workspace.panes[pane].current
  const [tagOpen, setTagOpen] = useState(false), [tag, setTag] = useState('')
  function sendToBoard(boardId: string) {
    const other = pane === 'left' ? 'right' : 'left'
    const target = w.workspace.split && w.workspace.panes[other].current.resourceId === boardId ? other : pane
    w.addToBoard(target, boardId, c.selected)
  }
  return <div className="batch-bar" role="toolbar" aria-label="批量整理" data-history-domain="library">
    <span aria-live="polite"><CheckCheck size={14} />已选 {c.selected.length} 项</span>
    <div>
      {c.module === 'trash' ? <>
        <Button size="sm" variant="outline" onClick={() => w.restoreSelected(pane)}><RotateCcw size={13} /><span>恢复</span></Button>
        <Button size="sm" variant="destructive" onClick={() => w.purgeSelected(pane)}><Trash2 size={13} /><span>彻底删除</span></Button>
      </> : <>
        <Dialog open={tagOpen} onOpenChange={(open, details) => { if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return } setTagOpen(open); if (!open) setTag('') }}>
          <DialogTrigger render={<Button size="sm" variant="outline" aria-label="批量标签" />}><Tags size={13} /><span>标签</span></DialogTrigger>
          <DialogContent onKeyDown={event => { if (event.nativeEvent.isComposing) event.stopPropagation() }}>
            <DialogHeader><DialogTitle>添加标签</DialogTitle><DialogDescription>为所选 {c.selected.length} 项添加一个标签，保留已有标签。</DialogDescription></DialogHeader>
            <form className="batch-tag-form" onSubmit={event => { event.preventDefault(); if (!tag.trim()) return; w.organizeSelected(pane, { tag: tag.trim() }); setTagOpen(false); setTag('') }}>
              <label htmlFor={`batch-tag-${pane}`}>标签名称</label>
              <Input id={`batch-tag-${pane}`} autoFocus value={tag} onChange={event => setTag(event.target.value)} onKeyDown={event => { if (event.nativeEvent.isComposing && event.key === 'Enter') event.preventDefault() }} />
              <DialogFooter><Button type="submit" size="sm" disabled={!tag.trim()}>添加到所选</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        <DropdownMenu><DropdownMenuTrigger render={<Button size="sm" variant="outline" aria-label="移到文件夹" disabled={!w.content.folders.length}><FolderInput size={13} /><span>移动</span></Button>} /><DropdownMenuContent align="end"><DropdownMenuLabel>移到文件夹</DropdownMenuLabel>{w.content.folders.map(folder => <DropdownMenuItem key={folder.id} onClick={() => w.organizeSelected(pane, { folderId: folder.id })}>{folder.name}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
        <DropdownMenu><DropdownMenuTrigger render={<Button size="sm" variant="outline"><Plus size={13} /><span>加入画板</span></Button>} /><DropdownMenuContent align="end"><DropdownMenuLabel>创建演示引用</DropdownMenuLabel>{w.content.boards.map(board => <DropdownMenuItem key={board.id} onClick={() => sendToBoard(board.id)}>{board.name}<SquareArrowOutUpRight size={12} /></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
        {c.module === 'inbox' && <Button size="sm" onClick={() => w.completeInbox(pane)}><Check size={13} />完成整理</Button>}
        <Button size="sm" variant="ghost" aria-label="移到回收站" onClick={() => w.trashSelected(pane)}><Trash2 size={13} /><span>回收站</span></Button>
      </>}
      <IconButton label="取消选择" icon={X} onClick={() => w.patchPane(pane, { selected: [] })} />
    </div>
  </div>
}

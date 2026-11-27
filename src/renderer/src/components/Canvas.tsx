/**
 * [INPUT]: 共享板实例、独立相机、编辑草稿与资源域历史。
 * [OUTPUT]: Canvas 的有限演示编辑、拖放、平移/缩放与键盘替代。
 * [POS]: 阶段 1 交互验证画布，未接生产白板引擎或素材持久层。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Hand, Maximize, Minus, MousePointer2, Plus, Redo2, StickyNote, Trash2, Type, Undo2 } from 'lucide-react'
import { contextSchema, type PaneId } from '../../../shared/contracts'
import type { BoardItem } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { IconButton } from './controls'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Textarea } from './ui/textarea'
import { ASSET_DRAG } from './Sidebar'

type Gesture = { kind: 'move' | 'pan'; pointer: number; startX: number; startY: number; dx: number; dy: number; items: string[]; assetIds: string[]; outside: boolean }

function findDropTarget(clientX: number, clientY: number, sourcePane: PaneId): HTMLElement | null {
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    if (!(element instanceof HTMLElement)) continue
    const target = element.closest<HTMLElement>('[data-asset-drop-key]')
    if (!target) continue
    if (target.dataset.assetDropPane === sourcePane) continue
    return target
  }
  return null
}

export function Canvas({ pane }: { pane: PaneId }) {
  const w = useWorkbench(), c = w.workspace.panes[pane].current
  const board = w.content.boards.find(b => b.id === c.resourceId)
  const surface = useRef<HTMLDivElement>(null)
  const [tool, setTool] = useState<'select' | 'hand'>('select')
  const [gesture, setGesture] = useState<Gesture | null>(null), gestureRef = useRef(gesture); gestureRef.current = gesture
  const [dropOver, setDropOver] = useState(false)
  const latest = useRef({ w, c }); latest.current = { w, c }
  const edit = w.editor?.pane === pane && w.editor.boardId === board?.id ? w.editor : null
  const items = board ? edit?.isNew ? [...board.items, edit.item] : board.items : []

  useEffect(() => {
    const element = surface.current!
    function wheel(event: WheelEvent) {
      if ((event.target as HTMLElement).closest('textarea,input,[data-slot="button"]')) return
      event.preventDefault()
      const { w: current, c: context } = latest.current
      current.focusPane(pane)
      const camera = context.camera
      if (event.ctrlKey || event.metaKey) {
        const rect = element.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top
        const zoom = Math.max(0.1, Math.min(4, camera.zoom * Math.exp(-event.deltaY * 0.005)))
        current.patchPane(pane, { camera: { x: x - (x - camera.x) * zoom / camera.zoom, y: y - (y - camera.y) * zoom / camera.zoom, zoom } })
      } else current.patchPane(pane, { camera: { ...camera, x: camera.x - event.deltaX, y: camera.y - event.deltaY } })
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [pane])

  function pointerDown(event: React.PointerEvent, item?: BoardItem) {
    if ((event.target as HTMLElement).closest('textarea,input,[data-canvas-control]')) return
    if (edit && item?.id === edit.item.id) return
    w.afterEdit(() => {
      const pan = tool === 'hand' || event.button === 1 || !item && event.altKey
      if (item && !pan) {
        if (event.metaKey || event.ctrlKey || event.shiftKey) { w.select(pane, item.id, true); return }
        if (!c.selected.includes(item.id)) w.select(pane, item.id)
      } else if (!pan) w.patchPane(pane, { selected: [] })
      const selected = item && c.selected.includes(item.id) ? c.selected : item ? [item.id] : []
      const assetIds = !pan && board
        ? [...new Set(board.items.filter(entry => selected.includes(entry.id) && entry.type === 'image' && entry.assetId).map(entry => entry.assetId!))]
        : []
      if (pan || item) {
        event.currentTarget.setPointerCapture(event.pointerId)
        setGesture({ kind: pan ? 'pan' : 'move', pointer: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0, items: selected, assetIds, outside: false })
      }
    })
    if (item || event.button === 1) event.preventDefault()
  }
  function pointerMove(event: React.PointerEvent) {
    const g = gestureRef.current
    if (!g || g.pointer !== event.pointerId) return
    const rect = surface.current!.getBoundingClientRect()
    const outside = g.kind === 'move' && g.assetIds.length > 0 && (
      event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
    )
    if (outside) {
      const target = findDropTarget(event.clientX, event.clientY, pane)
      const firstAsset = w.contentRef.current.assets.find(asset => asset.id === g.assetIds[0])
      const label = g.assetIds.length > 1 ? `${g.assetIds.length} 项素材` : firstAsset?.name ?? '图片素材'
      w.setAssetTransfer({
        sourcePane: pane,
        assetIds: g.assetIds,
        label,
        thumbnail: firstAsset?.image,
        x: event.clientX,
        y: event.clientY,
        targetKey: target?.dataset.assetDropKey ?? null,
        targetLabel: target?.dataset.assetDropLabel ?? null,
      })
    } else if (g.outside) {
      w.setAssetTransfer(null)
    }
    setGesture({ ...g, dx: event.clientX - g.startX, dy: event.clientY - g.startY, outside })
  }
  function pointerUp(event: React.PointerEvent) {
    const g = gestureRef.current
    if (!g) return
    setGesture(null)
    if (g.outside) {
      w.setAssetTransfer(null)
      const target = findDropTarget(event.clientX, event.clientY, pane)
      if (!target) return
      if (target.dataset.assetDropKind === 'canvas') {
        const targetPane = target.dataset.assetDropPane as PaneId | undefined
        const targetBoardId = target.dataset.assetDropBoard
        if (targetPane && targetBoardId) {
          const rect = target.getBoundingClientRect()
          const targetCamera = w.workspace.panes[targetPane].current.camera
          w.addToBoard(targetPane, targetBoardId, g.assetIds, {
            x: (event.clientX - rect.left - targetCamera.x) / targetCamera.zoom,
            y: (event.clientY - rect.top - targetCamera.y) / targetCamera.zoom,
          })
        }
        return
      }
      const rawContext = target.dataset.assetDropContext
      if (rawContext) {
        try {
          const parsed = contextSchema.safeParse(JSON.parse(rawContext))
          if (parsed.success) w.dropAssetsToContext(g.assetIds, parsed.data)
        } catch { /* ignore invalid drop context */ }
      }
      return
    }
    if (Math.abs(g.dx) + Math.abs(g.dy) < 3) return
    if (g.kind === 'pan') w.patchPane(pane, { camera: { ...c.camera, x: c.camera.x + g.dx, y: c.camera.y + g.dy } })
    else {
      const content = w.contentRef.current
      w.commit(board!.id, { ...content, boards: content.boards.map(b => b.id !== board!.id ? b : { ...b, items: b.items.map(item => g.items.includes(item.id) ? { ...item, x: item.x + g.dx / c.camera.zoom, y: item.y + g.dy / c.camera.zoom } : item) }) })
    }
  }
  function fit() {
    if (!board?.items.length) { w.patchPane(pane, { camera: { x: 40, y: 40, zoom: 1 } }); return }
    const rect = surface.current!.getBoundingClientRect()
    const left = Math.min(...board.items.map(i => i.x)), top = Math.min(...board.items.map(i => i.y))
    const right = Math.max(...board.items.map(i => i.x + i.width)), bottom = Math.max(...board.items.map(i => i.y + i.height))
    const zoom = Math.min(1, Math.max(0.1, Math.min((rect.width - 100) / (right - left), (rect.height - 170) / (bottom - top))))
    w.patchPane(pane, { camera: { zoom, x: (rect.width - (right - left) * zoom) / 2 - left * zoom, y: 60 - top * zoom } })
  }
  function create(type: 'note' | 'text') {
    const rect = surface.current!.getBoundingClientRect()
    w.createNote(pane, type, { x: (rect.width / 2 - c.camera.x) / c.camera.zoom - 125, y: (rect.height / 2 - c.camera.y) / c.camera.zoom - 75 })
  }
  function drop(event: React.DragEvent) {
    event.preventDefault(); setDropOver(false)
    try {
      const raw = event.dataTransfer.getData(ASSET_DRAG)
      if (raw.length > 16_000) throw new Error('size')
      const ids: unknown = JSON.parse(raw)
      if (!Array.isArray(ids) || !ids.length || ids.length > 128 || ids.some(id => typeof id !== 'string')) throw new Error('ids')
      const rect = surface.current!.getBoundingClientRect()
      w.addToBoard(pane, board!.id, ids, { x: (event.clientX - rect.left - c.camera.x) / c.camera.zoom, y: (event.clientY - rect.top - c.camera.y) / c.camera.zoom })
    } catch { w.setNotice('未识别的素材引用；未修改画板') }
  }
  const camera = { ...c.camera, x: c.camera.x + (gesture?.kind === 'pan' ? gesture.dx : 0), y: c.camera.y + (gesture?.kind === 'pan' ? gesture.dy : 0) }
  const transferHover = w.assetTransfer?.targetKey === `canvas:${pane}`
  return <div className={`canvas ${tool === 'hand' ? 'is-hand' : ''} ${dropOver || transferHover ? 'is-drop-over' : ''}`} ref={surface} data-testid={`canvas-${pane}`} data-asset-drop-key={board ? `canvas:${pane}` : undefined} data-asset-drop-kind={board ? 'canvas' : undefined} data-asset-drop-pane={pane} data-asset-drop-board={board?.id} data-asset-drop-label={board?.name ?? '画板'} aria-label="演示画布" tabIndex={0} onPointerDown={e => pointerDown(e)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { setGesture(null); w.setAssetTransfer(null) }} onKeyDownCapture={e => {
    if (e.key === 'Escape' && gesture) { e.preventDefault(); e.stopPropagation(); setGesture(null); w.setAssetTransfer(null) }
    if (e.target !== e.currentTarget || e.nativeEvent.isComposing) return
    if (e.key.toLowerCase() === 'v') setTool('select')
    if (e.key.toLowerCase() === 'h') setTool('hand')
    if (e.key === ' ' && !gesture) { e.preventDefault(); setTool('hand') }
  }} onKeyUp={e => { if (e.key === ' ') setTool('select') }} onDragOver={e => { if (e.dataTransfer.types.includes(ASSET_DRAG)) { e.preventDefault(); setDropOver(true) } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOver(false) }} onDrop={e => { if (e.dataTransfer.types.includes(ASSET_DRAG)) drop(e) }}>
    <div className="canvas-caption" aria-hidden="true">{board?.description}</div>
    <div className="canvas-world" style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}>{items.map(item => {
      const asset = w.content.assets.find(a => a.id === item.assetId)
      const moving = gesture?.kind === 'move' && gesture.items.includes(item.id)
      const offset = moving && !gesture.outside ? { x: gesture.dx / c.camera.zoom, y: gesture.dy / c.camera.zoom } : { x: 0, y: 0 }
      const ownEditor = edit?.item.id === item.id
      const locked = !ownEditor && w.editor?.boardId === board?.id && w.editor?.item.id === item.id
      return <div key={item.id} className={`board-object object-${item.type} ${c.selected.includes(item.id) ? 'is-selected' : ''} ${moving && gesture.outside ? 'is-transferring' : ''}`} style={{ left: item.x + offset.x, top: item.y + offset.y, width: item.width, minHeight: item.height, height: item.type === 'image' ? item.height : undefined }} onPointerDown={e => { e.stopPropagation(); if (!locked) pointerDown(e, item) }} onDoubleClick={e => { e.stopPropagation(); if (item.type === 'image' && item.assetId) w.preview(pane, item.assetId); else if (!locked) w.startEditor(pane, item) }} role="group" aria-label={item.type === 'image' ? `${asset?.name ?? '不可用图片'}，图片实例` : item.type === 'note' ? '便签' : '文字'}>
        {item.type === 'image' ? <img src={asset?.image} alt={asset?.name ?? '图片不可用'} draggable={false} /> : ownEditor ? <NoteEditor /> : <div className="board-text">{item.text || '空白文字'}{locked && <span className="editing-lock">另一栏正在编辑</span>}</div>}
        {c.selected.includes(item.id) && !ownEditor && <span className="object-selection" aria-hidden="true"><i /><i /><i /><i /></span>}
      </div>
    })}</div>
    {!items.length && <div className="canvas-empty"><StickyNote size={25} /><strong>从一张图，或一句话开始</strong><span>从库里拖入参考，或添加便签。</span><Button size="sm" variant="outline" onClick={() => create('note')}>添加便签</Button></div>}
    <div className="canvas-tools" data-canvas-control><IconButton label="选择工具 V" icon={MousePointer2} active={tool === 'select'} onClick={() => setTool('select')} /><IconButton label="平移工具 H / 空格" icon={Hand} active={tool === 'hand'} onClick={() => setTool('hand')} /><span className="tool-divider" /><IconButton label="添加便签 N" icon={StickyNote} onClick={() => create('note')} /><IconButton label="添加文字 T" icon={Type} onClick={() => create('text')} /><span className="tool-divider" /><IconButton label="撤销画板操作" icon={Undo2} disabled={!board || !w.histories[board.id]?.past.length} onClick={() => w.history('undo', board!.id)} /><IconButton label="重做画板操作" icon={Redo2} disabled={!board || !w.histories[board.id]?.future.length} onClick={() => w.history('redo', board!.id)} />{c.selected.length > 0 && <><span className="tool-divider" /><IconButton label="从板取下所选实例" icon={Trash2} onClick={() => w.removeSelected(pane)} /></>}</div>
    <div className="zoom-control" data-canvas-control><IconButton label="缩小" icon={Minus} onClick={() => w.patchPane(pane, { camera: { ...c.camera, zoom: Math.max(.1, c.camera.zoom - .1) } })} /><ZoomInput zoom={c.camera.zoom} onChange={zoom => w.patchPane(pane, { camera: { ...c.camera, zoom } })} /><IconButton label="放大" icon={Plus} onClick={() => w.patchPane(pane, { camera: { ...c.camera, zoom: Math.min(4, c.camera.zoom + .1) } })} /><span className="tool-divider" /><IconButton label="适配画板" icon={Maximize} onClick={fit} /></div>
    <span className="canvas-demo-label">演示板 · 内容仅本次运行</span>
  </div>
}

function NoteEditor() {
  const w = useWorkbench(), editor = w.editor!, input = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { input.current?.focus(); input.current?.select() }, [editor.item.id])
  return <Textarea ref={input} className="canvas-editor" aria-label={editor.item.type === 'note' ? '编辑便签' : '编辑文字'} placeholder="写下一点想法…" value={editor.draft} onChange={e => w.editDraft(e.target.value)} onBlur={() => w.finishEditor()} onCompositionStart={() => w.composition(true)} onCompositionEnd={e => { w.editDraft(e.currentTarget.value); w.composition(false) }} onKeyDown={e => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape' || e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); w.finishEditor(e.key === 'Escape') }
  }} />
}

function ZoomInput({ zoom, onChange }: { zoom: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState(String(Math.round(zoom * 100)))
  useEffect(() => setDraft(String(Math.round(zoom * 100))), [zoom])
  function submit() { const value = Number(draft.replace('%', '')); if (Number.isFinite(value)) onChange(Math.max(.1, Math.min(4, value / 100))); else setDraft(String(Math.round(zoom * 100))) }
  return <Input aria-label="缩放百分比" className="zoom-input" value={`${draft}%`} onChange={e => setDraft(e.target.value.replace('%', ''))} onBlur={submit} onKeyDown={e => { if (e.key === 'Enter') { submit(); e.currentTarget.blur() } }} />
}

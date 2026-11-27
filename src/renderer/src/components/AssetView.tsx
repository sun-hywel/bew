/**
 * [INPUT]: 当前窗格、浏览选择偏好、可见 asset 集合与共享板引用。
 * [OUTPUT]: BoardHome / AssetView 的网格、列表、单击预览、左上角多选、右下角独立详情和实例定位；已有选择不改变主体单击行为。
 * [POS]: 浏览与选择层；从不把板实例去重成新的素材记录。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useLayoutEffect, useRef, useState, type MouseEvent, type DragEvent } from 'react'
import { ArrowUpRight, Check, Image, Info, Layers2, Plus, Scan, Search } from 'lucide-react'
import type { PaneId } from '../../../shared/contracts'
import { folders, visibleAssets, type DemoAsset } from '../../../shared/demo'
import { canAcceptAssetDrop, useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from './ui/dropdown-menu'
import { ASSET_DRAG, parseAssetDrag } from './Sidebar'
import { EmptyState } from './controls'
import { AssetBatchBar } from './AssetBatchBar'

let draggingFromPane: PaneId | null = null

export function BoardHome({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  return <div className="board-home"><div className="home-heading"><div><span className="eyebrow">你的思考空间</span><h2>工作台</h2><p>把参考放在一起，让想法慢慢成形。</p></div><Button size="sm" onClick={() => w.newBoard()}><Plus size={15} />新建演示画板</Button></div><div className="section-heading"><span>画板</span><span>{w.content.boards.length}</span></div><div className="board-grid">{w.content.boards.map(board => <Button variant="ghost" key={board.id} className="board-card" onClick={() => w.navigatePane(pane, 'workbench', board.id)}><div className="board-thumbnail">{board.items.filter(i => i.type === 'image').slice(0, 3).map((item, index) => <img key={item.id} src={w.content.assets.find(a => a.id === item.assetId)?.image} alt="" className={`mini-image mini-${index}`} />)}<span className="mini-note">{board.items.find(i => i.type === 'note')?.text ?? '留一个想法…'}</span></div><div className="board-card-info"><span><strong>{board.name}</strong><small>{board.items.filter(i => i.type === 'image').length} 个图片实例 · 演示画板</small></span><ArrowUpRight size={15} /></div></Button>)}</div><div className="home-bottom"><Layers2 size={16} /><span>从空白开始，或者先去素材库看看。</span><Button variant="link" size="sm" onClick={() => w.navigatePane(pane, 'library')}>浏览素材<ArrowUpRight size={13} /></Button></div></div>
}

export function AssetView({ pane }: { pane: PaneId }) {
  const w = useWorkbench(), c = w.workspace.panes[pane].current
  const preferences = w.workspace.interaction
  const selecting = preferences.singleClick === 'select'
  const assets = visibleAssets(w.content, c)
  const board = w.content.boards.find(b => b.id === c.resourceId)
  const scroller = useRef<HTMLDivElement>(null)
  const [dropOver, setDropOver] = useState(false)
  const key = `${c.module}:${c.resourceId}:${c.view}`
  const acceptsDrop = canAcceptAssetDrop(c)
  const dropTargetKey = acceptsDrop ? `asset-view:${pane}` : undefined
  const dropTargetLabel = c.module === 'workbench'
    ? board?.name ?? '画板'
    : c.module === 'inbox'
      ? '待整理'
      : folders.find(f => f.id === c.resourceId)?.name
        ?? (c.query.startsWith('#') ? c.query.slice(1) : ({ reference: '参考素材', usable: '可用素材', unclassified: '未分类用途', all: '全部素材' })[c.purpose])
  const transferHover = Boolean(dropTargetKey && w.assetTransfer?.targetKey === dropTargetKey)
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = c.scroll[c.view === 'list' ? 'list' : 'grid'] }, [key])
  function saveScroll() {
    const top = scroller.current!.scrollTop
    if (top !== c.scroll[c.view === 'list' ? 'list' : 'grid']) w.patchPane(pane, { scroll: { ...c.scroll, [c.view]: top } })
  }
  function instances(assetId: string) { return board?.items.filter(i => i.assetId === assetId) ?? [] }
  function locate(itemId: string) {
    const item = board?.items.find(i => i.id === itemId)
    if (!item) return
    w.patchPane(pane, { view: 'canvas', selected: [item.id], camera: { x: 80 - item.x * 0.8, y: 100 - item.y * 0.8, zoom: 0.8 } })
  }
  function activate(event: MouseEvent, id: string, corner = false) {
    if (event.detail > 1) return
    const range = event.shiftKey && preferences.shiftClick
    const additive = (event.metaKey || event.ctrlKey) && preferences.commandClick
    if (corner || additive || range || selecting) {
      w.select(pane, id, true, range)
      return
    }
    w.preview(pane, id)
  }
  function drag(event: DragEvent, id: string) {
    draggingFromPane = pane
    event.dataTransfer.setData(ASSET_DRAG, JSON.stringify(c.selected.includes(id) ? c.selected : [id]))
    event.dataTransfer.effectAllowed = 'copy'
  }
  function dragEnd() {
    draggingFromPane = null
  }
  function selection(asset: DemoAsset) {
    return <Button variant="ghost" className="asset-action tile-check" aria-label={`选择 ${asset.name}`} aria-pressed={c.selected.includes(asset.id)} title={preferences.shiftClick ? '选择图片 · Shift 连选' : '选择图片'} onClick={event => activate(event, asset.id, true)}><span aria-hidden="true"><Check size={12} /></span></Button>
  }
  function details(asset: DemoAsset) {
    const active = w.inspector && w.workspace.activePane === pane && w.inspected[pane] === asset.id
    return <Button variant="ghost" className="asset-action tile-details" aria-label={`查看 ${asset.name} 的详情`} aria-pressed={active} aria-controls="workbench-inspector" title="查看详情" onClick={() => w.inspect(pane, asset.id)}><span aria-hidden="true"><Info size={16} /></span></Button>
  }
  function image(asset: DemoAsset) {
    return <Button variant="ghost" className={c.view === 'list' ? 'list-asset' : 'asset-image'} aria-label={`${selecting ? '切换选择' : '预览'} ${asset.name}`} title={selecting ? '点击加减选择 · 双击放大' : '点击放大'} onClick={event => activate(event, asset.id)} onDoubleClick={event => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey) w.preview(pane, asset.id) }} draggable onDragStart={event => drag(event, asset.id)} onDragEnd={dragEnd}><img src={asset.image} alt="" loading="lazy" />{c.view === 'list' && <span>{asset.name}</span>}</Button>
  }
  return <><div ref={scroller} className={`asset-scroll ${c.view === 'list' ? 'list-scroll' : ''} ${c.selected.length ? 'has-selection' : ''} ${dropOver || transferHover ? 'is-drop-over' : ''}`} data-asset-drop-key={dropTargetKey} data-asset-drop-pane={pane} data-asset-drop-label={dropTargetKey ? dropTargetLabel : undefined} data-asset-drop-context={acceptsDrop ? JSON.stringify(c) : undefined} onScroll={saveScroll} onDragOver={acceptsDrop ? event => {
    if (!event.dataTransfer.types.includes(ASSET_DRAG) || draggingFromPane === pane) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDropOver(true)
  } : undefined} onDragLeave={acceptsDrop ? event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(false)
  } : undefined} onDrop={acceptsDrop ? event => {
    if (!event.dataTransfer.types.includes(ASSET_DRAG) || draggingFromPane === pane) return
    event.preventDefault()
    setDropOver(false)
    const ids = parseAssetDrag(event)
    if (ids) w.dropAssetsToContext(ids, c, { pane })
  } : undefined} onClick={event => {
    if (preferences.clearOnBlank && c.selected.length && !(event.target as HTMLElement).closest('[data-asset-item],button,input,[role="menu"]')) w.patchPane(pane, { selected: [] })
  }}>
    {!assets.length ? <EmptyState icon={c.query || c.purpose !== 'all' ? Search : Image} title={c.query || c.purpose !== 'all' ? '没有匹配的素材' : c.module === 'inbox' ? '已整理完' : '这里还没有图片'} action={c.query || c.purpose !== 'all' ? <Button variant="outline" size="sm" onClick={() => w.filter(pane, { query: '', purpose: 'all' })}>清除筛选</Button> : <Button variant="outline" size="sm" onClick={() => w.navigatePane(pane, 'library', null)}>去素材库看看</Button>}>{c.query || c.purpose !== 'all' ? '试试其他关键词，或清除当前筛选。' : c.module === 'inbox' ? '素材仍保留在库中，随时可以找回来。' : '便签和文字仍在白板中；此集合只显示图片引用。'}</EmptyState> : c.view === 'list' ? <table className="asset-table">
      <thead><tr>{preferences.showSelectionCorner && <th aria-label="选择" />}<th>名称</th><th>用途</th><th className="asset-dimensions">尺寸</th><th>状态</th><th aria-label="详情" /></tr></thead>
      <tbody>{assets.map(asset => <tr key={asset.id} data-asset-item data-selected={c.selected.includes(asset.id)}>
        {preferences.showSelectionCorner && <td className="asset-select-cell">{selection(asset)}</td>}<td>{image(asset)}</td>
        <td>{asset.purposes.length ? asset.purposes.map(p => p === 'reference' ? '参考' : '可用').join('、') : '未分类'}</td>
        <td className="asset-dimensions">{asset.width} × {asset.height}</td><td>{c.module === 'workbench' ? `${instances(asset.id).length} 个实例` : asset.inbox ? '待整理' : '已整理'}</td><td className="asset-detail-cell">{details(asset)}</td>
      </tr>)}</tbody>
    </table> : <div className="asset-grid">{assets.map(asset => <div className={`asset-tile ${c.selected.includes(asset.id) ? 'is-selected' : ''}`} key={asset.id} data-asset-item>
      <div className="asset-media">{image(asset)}{preferences.showSelectionCorner && selection(asset)}{details(asset)}</div>
      <div className="asset-caption"><span>{asset.name}</span>{asset.inbox && <span className="inbox-dot" title="待整理" />}</div>
      <div className="asset-tags">{asset.tags.join(' · ')}{board && <DropdownMenu><DropdownMenuTrigger render={<Button size="xs" variant="ghost" className="instance-count">{instances(asset.id).length} 个实例<Scan size={11} /></Button>} /><DropdownMenuContent><DropdownMenuLabel>定位具体实例</DropdownMenuLabel>{instances(asset.id).map((item, index) => <DropdownMenuItem key={item.id} onClick={() => locate(item.id)}>实例 {index + 1} · {Math.round(item.x)}, {Math.round(item.y)}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}</div>
    </div>)}</div>}
  </div>{c.selected.length > 0 && <AssetBatchBar pane={pane} />}</>
}

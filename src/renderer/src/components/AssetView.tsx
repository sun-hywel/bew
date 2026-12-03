/**
 * [INPUT]: 依赖 useWorkbench、lib/drag、lib/context-display、shared/demo 与 @cloudflare/kumo 控件。
 * [OUTPUT]: 提供 BoardHome 与 AssetView（网格/列表、单击预览、角标多选、独立详情入口与素材拖放）。
 * [POS]: 浏览与选择层；从不把画板实例去重成新的素材记录。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useLayoutEffect, useRef, useState, type MouseEvent, type DragEvent } from 'react'
import { ArrowUpRight, Check, Image, ImagePlus, Info, Layers2, Plus, Scan, Search, Trash2 } from 'lucide-react'
import { Badge, Button, DropdownMenu, LayerCard, Table } from '@cloudflare/kumo'
import type { PaneId } from '../../../shared/contracts'
import { visibleAssets, type DemoAsset } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { ASSET_DRAG, attachAssetDragGhost, canAcceptAssetDrop, getAssetDragSourcePane, isExternalFileDrag, parseAssetDrag, setAssetDragSourcePane } from '../lib/drag'
import { describeContextTitle } from '../lib/context-display'
import { cn } from '../lib/utils'
import { EmptyState } from './controls'
import { AssetBatchBar } from './AssetBatchBar'

export function BoardHome({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-6 py-8 @[560px]:px-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium tracking-wider text-kumo-subtle uppercase">你的思考空间</span>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-kumo-strong">工作台</h2>
          <p className="mt-1 text-xs text-kumo-subtle">把参考放在一起，让想法慢慢成形。</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => w.newBoard()}>
          <Plus size={15} className="mr-1" />
          {w.persistentLibrary ? '新建画板' : '新建演示画板'}
        </Button>
      </div>

      <div className="mb-3 flex items-center justify-between text-xs font-medium text-kumo-subtle">
        <span>画板</span>
        <Badge variant="secondary">{w.content.boards.length}</Badge>
      </div>

      {w.content.boards.length ? (
        <div className="grid grid-cols-1 gap-4 @[520px]:grid-cols-2 @[860px]:grid-cols-3">
          {w.content.boards.map(board => (
            <LayerCard
              key={board.id}
              className="group cursor-pointer overflow-hidden transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                className="flex w-full flex-col text-left focus-visible:outline-2 focus-visible:outline-kumo-focus"
                onClick={() => w.navigatePane(pane, 'workbench', board.id)}
              >
                <div className="relative h-44 w-full overflow-hidden bg-kumo-recessed">
                  {board.items.filter(i => i.type === 'image').slice(0, 3).map((item, index) => {
                    const src = w.content.assets.find(a => a.id === item.assetId)?.thumbnail
                    const pos = index === 0 ? 'left-[10%] -rotate-2' : index === 1 ? 'left-[35%] rotate-1' : 'left-[60%] -rotate-1'
                    return src ? (
                      <img
                        key={item.id}
                        src={src}
                        alt=""
                        className={cn('absolute top-[18%] h-[58%] w-[29%] rounded object-cover shadow-sm', pos)}
                      />
                    ) : null
                  })}
                  <span className="absolute left-[49%] top-[56%] h-[70px] w-[36%] rotate-2 overflow-hidden rounded border border-kumo-line bg-kumo-base p-2.5 text-[10px] leading-relaxed text-kumo-default shadow-xs">
                    {board.items.find(i => i.type === 'note')?.text ?? '留一个想法…'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-kumo-base px-4 py-3">
                  <span className="min-w-0">
                    <strong className="block truncate text-sm font-medium text-kumo-strong">{board.name}</strong>
                    <small className="block truncate text-[11px] text-kumo-subtle">
                      {board.items.filter(i => i.type === 'image').length} 个图片实例 · {w.persistentLibrary ? 'Excalidraw 画板' : '演示画板'}
                    </small>
                  </span>
                  <ArrowUpRight size={15} className="shrink-0 text-kumo-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            </LayerCard>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Layers2}
          title="还没有画板"
          action={
            <Button variant="primary" size="sm" onClick={() => w.newBoard()}>
              <Plus size={14} className="mr-1" />新建画板
            </Button>
          }
        >
          新建一块生产白板，从素材库拖入图片参考、记录想法，关闭重开后自动保存。
        </EmptyState>
      )}

      <div className="mt-8 flex items-center gap-2 border-t border-kumo-hairline pt-4 text-xs text-kumo-subtle">
        <Layers2 size={15} />
        <span>从空白开始，或者先去素材库看看。</span>
        <Button variant="ghost" size="xs" className="text-kumo-link" onClick={() => w.navigatePane(pane, 'library')}>
          浏览素材<ArrowUpRight size={13} className="ml-0.5" />
        </Button>
      </div>
    </div>
  )
}

export function AssetView({ pane }: { pane: PaneId }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const preferences = w.workspace.interaction
  const selecting = preferences.singleClick === 'select'
  const assets = visibleAssets(w.content, c)
  const board = w.content.boards.find(b => b.id === c.resourceId)
  const scroller = useRef<HTMLDivElement>(null)
  const [dropOver, setDropOver] = useState(false)
  const key = `${c.module}:${c.resourceId}:${c.view}`
  const acceptsDrop = canAcceptAssetDrop(c)
  const acceptsExternal = w.persistentLibrary && c.module !== 'trash'
  const dropTargetKey = acceptsDrop ? `asset-view:${pane}` : undefined
  const dropTargetLabel = describeContextTitle(c, w.content.boards, w.content.folders, { tagPrefix: false })
  const transferHover = Boolean(dropTargetKey && w.assetTransfer?.targetKey === dropTargetKey)

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = c.scroll[c.view === 'list' ? 'list' : 'grid']
  }, [key])

  function saveScroll() {
    const top = scroller.current!.scrollTop
    if (top !== c.scroll[c.view === 'list' ? 'list' : 'grid']) {
      w.patchPane(pane, { scroll: { ...c.scroll, [c.view]: top } })
    }
  }

  function instances(assetId: string) {
    return board?.items.filter(i => i.assetId === assetId) ?? []
  }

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
    const ids = c.selected.includes(id) ? c.selected : [id]
    if (event.altKey && w.persistentLibrary && c.module !== 'trash') {
      event.preventDefault()
      setAssetDragSourcePane(null)
      w.startNativeDrag(ids)
      return
    }
    setAssetDragSourcePane(pane)
    event.dataTransfer.setData(ASSET_DRAG, JSON.stringify(ids))
    event.dataTransfer.effectAllowed = 'copy'
    const current = w.content.assets.find(a => a.id === id)
    attachAssetDragGhost(event, current?.name ?? '所选素材', ids.length, current?.thumbnail)
  }

  function dragEnd() {
    setAssetDragSourcePane(null)
  }

  function selection(asset: DemoAsset, inList = false) {
    const isSelected = c.selected.includes(asset.id)
    return (
      <Button
        variant="ghost"
        size="xs"
        shape="square"
        className={cn(
          'tile-check size-7 p-0 transition-opacity',
          !inList && 'absolute left-2 top-2 z-10',
          isSelected
            ? 'opacity-100'
            : inList
              ? 'opacity-70 hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100'
              : 'opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100',
        )}
        aria-label={`选择 ${asset.name}`}
        aria-pressed={isSelected}
        title={preferences.shiftClick ? '选择图片 · Shift 连选' : '选择图片'}
        onClick={event => activate(event, asset.id, true)}
      >
        <span
          aria-hidden="true"
          className={cn(
            'grid size-5 place-items-center rounded border shadow-xs transition-colors',
            isSelected
              ? 'border-kumo-brand bg-kumo-brand text-kumo-inverse'
              : 'border-kumo-line bg-kumo-base/95 text-transparent hover:border-kumo-interact',
          )}
        >
          <Check size={12} strokeWidth={2.5} />
        </span>
      </Button>
    )
  }

  function details(asset: DemoAsset, inList = false) {
    const active = w.inspector && w.workspace.activePane === pane && w.inspected[pane] === asset.id
    return (
      <Button
        variant="ghost"
        size="xs"
        shape="square"
        className={cn(
          'tile-details size-7 p-0 transition-opacity',
          !inList && 'absolute right-2 top-2 z-10',
          active
            ? 'opacity-100'
            : inList
              ? 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100'
              : 'opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100',
        )}
        aria-label={`查看 ${asset.name} 的详情`}
        aria-pressed={active}
        aria-controls="workbench-inspector"
        title="查看详情"
        onClick={() => w.inspect(pane, asset.id)}
      >
        <span
          aria-hidden="true"
          className={cn(
            'grid size-6 place-items-center rounded-md border shadow-xs',
            active
              ? 'border-kumo-brand bg-kumo-info-tint text-kumo-info'
              : 'border-kumo-line bg-kumo-base/95 text-kumo-default',
          )}
        >
          <Info size={14} />
        </span>
      </Button>
    )
  }

  function image(asset: DemoAsset) {
    const isList = c.view === 'list'
    return (
      <button
        type="button"
        className={cn(
          isList
            ? 'flex w-full items-center gap-3 rounded-md p-1 text-left text-xs text-kumo-default hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-kumo-focus'
            : 'asset-image block h-[168px] w-full overflow-hidden rounded-lg border border-kumo-hairline bg-kumo-recessed focus-visible:outline-2 focus-visible:outline-kumo-focus',
        )}
        aria-label={`${selecting ? '切换选择' : '预览'} ${asset.name}`}
        title={
          w.persistentLibrary
            ? `${selecting ? '点击加减选择 · 双击放大' : '点击放大'} · ⌥ 拖拽到外部软件`
            : selecting ? '点击加减选择 · 双击放大' : '点击放大'
        }
        onClick={event => activate(event, asset.id)}
        onDoubleClick={event => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey) w.preview(pane, asset.id)
        }}
        draggable
        onDragStart={event => drag(event, asset.id)}
        onDragEnd={dragEnd}
      >
        <img
          src={asset.thumbnail}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(
            isList ? 'size-10 shrink-0 rounded object-cover' : 'size-full object-cover transition-transform duration-150 group-hover/tile:scale-[1.02]',
          )}
        />
        {isList && <span className="min-w-0 flex-1 truncate font-medium text-kumo-strong">{asset.name}</span>}
      </button>
    )
  }

  const hasFilter = Boolean(c.query || c.purpose !== 'all')
  const emptyTitle = hasFilter
    ? '没有匹配的素材'
    : c.module === 'trash'
      ? '回收站为空'
      : c.module === 'inbox'
        ? '已整理完'
        : '这里还没有图片'
  const emptyAction = hasFilter
    ? <Button variant="outline" size="sm" onClick={() => w.filter(pane, { query: '', purpose: 'all' })}>清除筛选</Button>
    : c.module === 'trash'
      ? undefined
      : w.persistentLibrary && c.module !== 'workbench'
        ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => void w.importAssets({ folderId: c.module === 'library' ? c.resourceId : null, inbox: true })}
          >
            <ImagePlus size={14} className="mr-1.5" />导入图片
          </Button>
        )
        : <Button variant="outline" size="sm" onClick={() => w.navigatePane(pane, 'library', null)}>去素材库看看</Button>
  const emptyBody = hasFilter
    ? '试试其他关键词，或清除当前筛选。'
    : c.module === 'trash'
      ? '移入回收站的素材会暂存在这里，可以随时恢复或彻底删除。'
      : c.module === 'inbox'
        ? '素材仍保留在库中，随时可以找回来。'
        : c.module === 'workbench'
          ? '便签和文字仍在白板中；此集合只显示图片引用。'
          : w.persistentLibrary
            ? '从本机导入图片，原件会安全复制到托管目录，原路径文件不会被移动或替换。'
            : '当前集合还没有素材。'

  return (
    <>
      <div
        ref={scroller}
        className={cn(
          'flex-1 overflow-y-auto px-4 py-5 @[480px]:px-6',
          c.selected.length > 0 && 'pb-20',
          (dropOver || transferHover) && 'ring-2 ring-inset ring-kumo-brand bg-kumo-info-tint/30',
        )}
        data-asset-drop-key={dropTargetKey}
        data-asset-drop-pane={pane}
        data-asset-drop-label={dropTargetKey ? dropTargetLabel : undefined}
        data-asset-drop-context={acceptsDrop ? JSON.stringify(c) : undefined}
        onScroll={saveScroll}
        onDragOver={acceptsDrop || acceptsExternal ? event => {
          if (acceptsExternal && isExternalFileDrag(event)) {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
            setDropOver(true)
            return
          }
          if (!acceptsDrop || !event.dataTransfer.types.includes(ASSET_DRAG) || getAssetDragSourcePane() === pane) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
          setDropOver(true)
        } : undefined}
        onDragLeave={acceptsDrop || acceptsExternal ? event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(false)
        } : undefined}
        onDrop={acceptsDrop || acceptsExternal ? event => {
          if (acceptsExternal && isExternalFileDrag(event)) {
            event.preventDefault()
            setDropOver(false)
            const files = Array.from(event.dataTransfer.files)
            if (!files.length) return
            const folderId = c.module === 'library' ? c.resourceId : null
            void w.importDroppedFiles(files, { folderId, inbox: true }).then(imported => {
              if (c.module === 'workbench' && c.resourceId && imported.length) {
                w.addToBoard(pane, c.resourceId, imported.map(a => a.id))
              }
            })
            return
          }
          if (!acceptsDrop || !event.dataTransfer.types.includes(ASSET_DRAG) || getAssetDragSourcePane() === pane) return
          event.preventDefault()
          setDropOver(false)
          const ids = parseAssetDrag(event)
          if (ids) w.dropAssetsToContext(ids, c, { pane })
        } : undefined}
        onClick={event => {
          if (preferences.clearOnBlank && c.selected.length && !(event.target as HTMLElement).closest('[data-asset-item],button,input,[role="menu"]')) {
            w.patchPane(pane, { selected: [] })
          }
        }}
      >
        {!assets.length ? (
          <EmptyState icon={hasFilter ? Search : c.module === 'trash' ? Trash2 : Image} title={emptyTitle} action={emptyAction}>
            {emptyBody}
          </EmptyState>
        ) : c.view === 'list' ? (
          <Table className="text-xs">
            <Table.Header variant="compact">
              <Table.Row>
                {preferences.showSelectionCorner && <Table.Head className="w-9" aria-label="选择" />}
                <Table.Head>名称</Table.Head>
                <Table.Head>用途</Table.Head>
                <Table.Head className="hidden @[480px]:table-cell">尺寸</Table.Head>
                <Table.Head>状态</Table.Head>
                <Table.Head className="w-9" aria-label="详情" />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {assets.map(asset => {
                const isSelected = c.selected.includes(asset.id)
                return (
                  <Table.Row
                    key={asset.id}
                    variant={isSelected ? 'selected' : 'default'}
                    data-asset-item
                    data-selected={isSelected}
                    className="group/row"
                  >
                    {preferences.showSelectionCorner && <Table.Cell>{selection(asset, true)}</Table.Cell>}
                    <Table.Cell>{image(asset)}</Table.Cell>
                    <Table.Cell className="whitespace-nowrap">
                      {asset.purposes.length ? asset.purposes.map(p => p === 'reference' ? '参考' : '可用').join('、') : '未分类'}
                    </Table.Cell>
                    <Table.Cell className="hidden whitespace-nowrap tabular-nums @[480px]:table-cell">
                      {asset.width} × {asset.height}
                    </Table.Cell>
                    <Table.Cell className="whitespace-nowrap">
                      {c.module === 'workbench' ? `${instances(asset.id).length} 个实例` : asset.inbox ? '待整理' : '已整理'}
                    </Table.Cell>
                    <Table.Cell>{details(asset, true)}</Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 @[540px]:grid-cols-3 @[800px]:grid-cols-4 @[1100px]:grid-cols-5">
            {assets.map(asset => {
              const isSelected = c.selected.includes(asset.id)
              return (
                <div
                  key={asset.id}
                  data-asset-item
                  className={cn(
                    'asset-tile group/tile flex flex-col gap-1.5 rounded-lg p-1 transition-colors',
                    isSelected && 'is-selected bg-kumo-info-tint/60 ring-1 ring-kumo-brand',
                  )}
                >
                  <div className="relative">
                    {image(asset)}
                    {preferences.showSelectionCorner && selection(asset)}
                    {details(asset)}
                  </div>
                  <div className="flex items-center gap-1.5 px-0.5 text-xs font-medium text-kumo-default">
                    <span className="min-w-0 flex-1 truncate">{asset.name}</span>
                    {asset.inbox && <span className="size-1.5 shrink-0 rounded-full bg-kumo-brand" title="待整理" />}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 px-0.5 text-[11px] text-kumo-subtle">
                    <span className="min-w-0 flex-1 truncate">{asset.tags.join(' · ')}</span>
                    {board && (
                      <DropdownMenu>
                        <DropdownMenu.Trigger
                          render={
                            <Button size="xs" variant="ghost" className="h-5 gap-1 px-1.5 text-[10px]">
                              {instances(asset.id).length} 个实例<Scan size={11} />
                            </Button>
                          }
                        />
                        <DropdownMenu.Content>
                          <DropdownMenu.Group>
                            <DropdownMenu.Label>定位具体实例</DropdownMenu.Label>
                            {instances(asset.id).map((item, index) => (
                              <DropdownMenu.Item key={item.id} onClick={() => locate(item.id)}>
                                实例 {index + 1} · {Math.round(item.x)}, {Math.round(item.y)}
                              </DropdownMenu.Item>
                            ))}
                          </DropdownMenu.Group>
                        </DropdownMenu.Content>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {c.selected.length > 0 && <AssetBatchBar pane={pane} />}
    </>
  )
}

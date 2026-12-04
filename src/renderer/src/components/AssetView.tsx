/**
 * [INPUT]: 依赖 useWorkbench、useVirtualWindow、lib/drag、lib/context-display、shared/demo 与 @cloudflare/kumo 控件。
 * [OUTPUT]: 提供 BoardHome 与虚拟化 AssetView（网格/列表虚拟滚动、高级筛选栏、单击预览、角标多选、独立详情入口与素材拖放）。
 * [POS]: 浏览与选择层；从不把画板实例去重成新的素材记录。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { memo, useCallback, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { ArrowUpRight, Check, Image, ImagePlus, Info, Layers2, Plus, Scan, Search, Trash2 } from 'lucide-react'
import { Badge, Button, DropdownMenu, LayerCard, Table } from '@cloudflare/kumo'
import { defaultAssetFilters, type PaneId } from '../../../shared/contracts'
import { countActiveAdvancedFilters, hasActiveFilters, visibleAssets, type BoardItem, type DemoAsset } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import {
  computeVirtualRange,
  GRID_ROW_HEIGHT,
  GRID_TILE_HEIGHT,
  gridColumnsForWidth,
  LIST_ROW_HEIGHT,
  useVirtualWindow,
} from '../hooks/useVirtualWindow'
import { ASSET_DRAG, attachAssetDragGhost, canAcceptAssetDrop, getAssetDragSourcePane, isExternalFileDrag, parseAssetDrag, setAssetDragSourcePane } from '../lib/drag'
import { describeContextTitle } from '../lib/context-display'
import { cn } from '../lib/utils'
import { EmptyState } from './controls'
import { AssetBatchBar } from './AssetBatchBar'
import { AssetFilterBar } from './AssetFilterBar'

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
                    const src = item.assetId ? w.libraryStats.assetById.get(item.assetId)?.thumbnail : undefined
                    const pos = index === 0 ? 'left-[10%] -rotate-2' : index === 1 ? 'left-[35%] rotate-1' : 'left-[60%] -rotate-1'
                    return src ? (
                      <img
                        key={item.id}
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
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

type TileProps = {
  asset: DemoAsset
  isSelected: boolean
  isInspected: boolean
  showSelectionCorner: boolean
  shiftClick: boolean
  selecting: boolean
  persistentLibrary: boolean
  boardInstances?: BoardItem[]
  onActivate: (event: MouseEvent, id: string, corner?: boolean) => void
  onPreview: (id: string) => void
  onInspect: (id: string) => void
  onDragStart: (event: DragEvent, id: string) => void
  onDragEnd: () => void
  onLocate: (itemId: string) => void
}

function SelectionButton({
  asset,
  isSelected,
  shiftClick,
  inList,
  onActivate,
}: {
  asset: DemoAsset
  isSelected: boolean
  shiftClick: boolean
  inList: boolean
  onActivate: (event: MouseEvent, id: string, corner?: boolean) => void
}) {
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
      title={shiftClick ? '选择图片 · Shift 连选' : '选择图片'}
      onClick={event => onActivate(event, asset.id, true)}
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

function DetailsButton({
  asset,
  isInspected,
  inList,
  onInspect,
}: {
  asset: DemoAsset
  isInspected: boolean
  inList: boolean
  onInspect: (id: string) => void
}) {
  return (
    <Button
      variant="ghost"
      size="xs"
      shape="square"
      className={cn(
        'tile-details size-7 p-0 transition-opacity',
        !inList && 'absolute right-2 top-2 z-10',
        isInspected
          ? 'opacity-100'
          : inList
            ? 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100'
            : 'opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100',
      )}
      aria-label={`查看 ${asset.name} 的详情`}
      aria-pressed={isInspected}
      aria-controls="workbench-inspector"
      title="查看详情"
      onClick={() => onInspect(asset.id)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-6 place-items-center rounded-md border shadow-xs',
          isInspected
            ? 'border-kumo-brand bg-kumo-info-tint text-kumo-info'
            : 'border-kumo-line bg-kumo-base/95 text-kumo-default',
        )}
      >
        <Info size={14} />
      </span>
    </Button>
  )
}

function AssetTrigger({
  asset,
  isList,
  selecting,
  persistentLibrary,
  onActivate,
  onPreview,
  onDragStart,
  onDragEnd,
}: {
  asset: DemoAsset
  isList: boolean
  selecting: boolean
  persistentLibrary: boolean
  onActivate: (event: MouseEvent, id: string, corner?: boolean) => void
  onPreview: (id: string) => void
  onDragStart: (event: DragEvent, id: string) => void
  onDragEnd: () => void
}) {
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
        persistentLibrary
          ? `${selecting ? '点击加减选择 · 双击放大' : '点击放大'} · ⌥ 拖拽到外部软件`
          : selecting ? '点击加减选择 · 双击放大' : '点击放大'
      }
      onClick={event => onActivate(event, asset.id)}
      onDoubleClick={event => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey) onPreview(asset.id)
      }}
      draggable
      onDragStart={event => onDragStart(event, asset.id)}
      onDragEnd={onDragEnd}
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

const AssetGridTile = memo(function AssetGridTile({
  asset,
  isSelected,
  isInspected,
  showSelectionCorner,
  shiftClick,
  selecting,
  persistentLibrary,
  boardInstances,
  onActivate,
  onPreview,
  onInspect,
  onDragStart,
  onDragEnd,
  onLocate,
}: TileProps) {
  return (
    <div
      data-asset-item
      className={cn(
        'asset-tile group/tile flex h-full flex-col gap-1.5 rounded-lg p-1 transition-colors',
        isSelected && 'is-selected bg-kumo-info-tint/60 ring-1 ring-kumo-brand',
      )}
    >
      <div className="relative">
        <AssetTrigger
          asset={asset}
          isList={false}
          selecting={selecting}
          persistentLibrary={persistentLibrary}
          onActivate={onActivate}
          onPreview={onPreview}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
        {showSelectionCorner && (
          <SelectionButton
            asset={asset}
            isSelected={isSelected}
            shiftClick={shiftClick}
            inList={false}
            onActivate={onActivate}
          />
        )}
        <DetailsButton
          asset={asset}
          isInspected={isInspected}
          inList={false}
          onInspect={onInspect}
        />
      </div>
      <div className="flex items-center gap-1.5 px-0.5 text-xs font-medium text-kumo-default">
        <span className="min-w-0 flex-1 truncate">{asset.name}</span>
        {asset.inbox && <span className="size-1.5 shrink-0 rounded-full bg-kumo-brand" title="待整理" />}
      </div>
      <div className="flex flex-wrap items-center gap-1 px-0.5 text-[11px] text-kumo-subtle">
        <span className="min-w-0 flex-1 truncate">{asset.tags.join(' · ')}</span>
        {boardInstances && (
          <DropdownMenu>
            <DropdownMenu.Trigger
              render={
                <Button size="xs" variant="ghost" className="h-5 gap-1 px-1.5 text-[10px]">
                  {boardInstances.length} 个实例<Scan size={11} />
                </Button>
              }
            />
            <DropdownMenu.Content>
              <DropdownMenu.Group>
                <DropdownMenu.Label>定位具体实例</DropdownMenu.Label>
                {boardInstances.map((item, index) => (
                  <DropdownMenu.Item key={item.id} onClick={() => onLocate(item.id)}>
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
})

type ListRowProps = Omit<TileProps, 'boardInstances' | 'onLocate'> & {
  isWorkbench: boolean
  instanceCount: number
}

const AssetListRow = memo(function AssetListRow({
  asset,
  isSelected,
  isInspected,
  showSelectionCorner,
  shiftClick,
  selecting,
  persistentLibrary,
  isWorkbench,
  instanceCount,
  onActivate,
  onPreview,
  onInspect,
  onDragStart,
  onDragEnd,
}: ListRowProps) {
  return (
    <Table.Row
      variant={isSelected ? 'selected' : 'default'}
      data-asset-item
      data-selected={isSelected}
      className="group/row h-14"
    >
      {showSelectionCorner && (
        <Table.Cell>
          <SelectionButton
            asset={asset}
            isSelected={isSelected}
            shiftClick={shiftClick}
            inList
            onActivate={onActivate}
          />
        </Table.Cell>
      )}
      <Table.Cell>
        <AssetTrigger
          asset={asset}
          isList
          selecting={selecting}
          persistentLibrary={persistentLibrary}
          onActivate={onActivate}
          onPreview={onPreview}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      </Table.Cell>
      <Table.Cell className="whitespace-nowrap">
        {asset.purposes.length ? asset.purposes.map(p => p === 'reference' ? '参考' : '可用').join('、') : '未分类'}
      </Table.Cell>
      <Table.Cell className="hidden whitespace-nowrap tabular-nums @[480px]:table-cell">
        {asset.width} × {asset.height}
      </Table.Cell>
      <Table.Cell className="whitespace-nowrap">
        {isWorkbench ? `${instanceCount} 个实例` : asset.inbox ? '待整理' : '已整理'}
      </Table.Cell>
      <Table.Cell>
        <DetailsButton
          asset={asset}
          isInspected={isInspected}
          inList
          onInspect={onInspect}
        />
      </Table.Cell>
    </Table.Row>
  )
})

export function AssetView({ pane, assets: providedAssets }: { pane: PaneId; assets?: DemoAsset[] }) {
  const w = useWorkbench()
  const c = w.workspace.panes[pane].current
  const preferences = w.workspace.interaction
  const selecting = preferences.singleClick === 'select'
  const assets = providedAssets ?? visibleAssets(w.content, c)
  const board = c.module === 'workbench' ? w.content.boards.find(b => b.id === c.resourceId) : undefined
  const scroller = useRef<HTMLDivElement>(null)
  const [dropOver, setDropOver] = useState(false)
  const resetKey = `${c.module}:${c.resourceId}:${c.view}`
  const isList = c.view === 'list'
  const acceptsDrop = canAcceptAssetDrop(c)
  const acceptsExternal = w.persistentLibrary && c.module !== 'trash'
  const dropTargetKey = acceptsDrop ? `asset-view:${pane}` : undefined
  const dropTargetLabel = describeContextTitle(c, w.content.boards, w.content.folders, { tagPrefix: false })
  const transferHover = Boolean(dropTargetKey && w.assetTransfer?.targetKey === dropTargetKey)

  const showFilterBar =
    w.filterBarOpen[pane] ||
    countActiveAdvancedFilters(c.filters) > 0 ||
    (c.filters?.sortBy ?? 'newest') !== 'newest'

  const selectedRef = useRef(c.selected)
  selectedRef.current = c.selected
  const scrollRef = useRef(c.scroll)
  scrollRef.current = c.scroll
  const viewKey = isList ? 'list' : 'grid'

  const handleScrollCommit = useCallback((top: number) => {
    const current = scrollRef.current
    if (top !== current[viewKey]) {
      w.patchPane(pane, { scroll: { ...current, [viewKey]: top } })
    }
  }, [pane, viewKey, w.patchPane])

  const { scrollTop, viewportWidth, viewportHeight, handleScroll } = useVirtualWindow(scroller, {
    initialScrollTop: c.scroll[viewKey],
    resetKey,
    onScrollCommit: handleScrollCommit,
  })

  const selectedSet = useMemo(() => new Set(c.selected), [c.selected])
  const inspectedAssetId = w.inspector && w.workspace.activePane === pane ? w.inspected[pane] : null

  const instancesByAsset = useMemo(() => {
    if (!board) return null
    const map = new Map<string, BoardItem[]>()
    for (const item of board.items) {
      if (!item.assetId) continue
      const list = map.get(item.assetId)
      if (list) list.push(item)
      else map.set(item.assetId, [item])
    }
    return map
  }, [board])

  const handleLocate = useCallback((itemId: string) => {
    const item = board?.items.find(i => i.id === itemId)
    if (!item) return
    w.patchPane(pane, { view: 'canvas', selected: [item.id], camera: { x: 80 - item.x * 0.8, y: 100 - item.y * 0.8, zoom: 0.8 } })
  }, [board, pane, w.patchPane])

  const handleActivate = useCallback((event: MouseEvent, id: string, corner = false) => {
    if (event.detail > 1) return
    const range = event.shiftKey && preferences.shiftClick
    const additive = (event.metaKey || event.ctrlKey) && preferences.commandClick
    if (corner || additive || range || selecting) {
      w.select(pane, id, true, range)
      return
    }
    w.preview(pane, id)
  }, [pane, preferences.commandClick, preferences.shiftClick, selecting, w.preview, w.select])

  const handlePreview = useCallback((id: string) => {
    w.preview(pane, id)
  }, [pane, w.preview])

  const handleInspect = useCallback((id: string) => {
    w.inspect(pane, id)
  }, [pane, w.inspect])

  const handleDragStart = useCallback((event: DragEvent, id: string) => {
    const currentSelected = selectedRef.current
    const ids = currentSelected.includes(id) ? currentSelected : [id]
    if (event.altKey && w.persistentLibrary && c.module !== 'trash') {
      event.preventDefault()
      setAssetDragSourcePane(null)
      w.startNativeDrag(ids)
      return
    }
    setAssetDragSourcePane(pane)
    event.dataTransfer.setData(ASSET_DRAG, JSON.stringify(ids))
    event.dataTransfer.effectAllowed = 'copy'
    const current = w.libraryStats.assetById.get(id)
    attachAssetDragGhost(event, current?.name ?? '所选素材', ids.length, current?.thumbnail)
  }, [c.module, pane, w.libraryStats.assetById, w.persistentLibrary, w.startNativeDrag])

  const handleDragEnd = useCallback(() => {
    setAssetDragSourcePane(null)
  }, [])

  const columns = gridColumnsForWidth(viewportWidth)
  const totalGridRows = Math.ceil(assets.length / columns)
  const gridRange = useMemo(() => computeVirtualRange({
    totalRows: isList ? 0 : totalGridRows,
    rowHeight: GRID_ROW_HEIGHT,
    scrollTop,
    viewportHeight,
    overscan: 3,
  }), [isList, scrollTop, totalGridRows, viewportHeight])

  const listRange = useMemo(() => computeVirtualRange({
    totalRows: isList ? assets.length : 0,
    rowHeight: LIST_ROW_HEIGHT,
    scrollTop,
    viewportHeight,
    overscan: 6,
  }), [assets.length, isList, scrollTop, viewportHeight])

  const hasFilter = hasActiveFilters(c)
  const emptyTitle = hasFilter
    ? '没有匹配的素材'
    : c.module === 'trash'
      ? '回收站为空'
      : c.module === 'inbox'
        ? '已整理完'
        : '这里还没有图片'
  const emptyAction = hasFilter
    ? (
      <Button
        variant="outline"
        size="sm"
        onClick={() => w.filter(pane, { query: '', purpose: 'all', filters: { ...defaultAssetFilters } })}
      >
        清除筛选
      </Button>
    )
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

  const colSpan = preferences.showSelectionCorner ? 6 : 5

  return (
    <>
      {showFilterBar && <AssetFilterBar pane={pane} />}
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
        onScroll={handleScroll}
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
        ) : isList ? (
          <Table className="text-xs">
            <Table.Header variant="compact" className="sticky top-0 z-10 bg-kumo-base">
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
              {listRange.offsetTop > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={colSpan} style={{ height: listRange.offsetTop }} className="border-0 p-0" />
                </tr>
              )}
              {assets.slice(listRange.startRow, listRange.endRow).map(asset => (
                <AssetListRow
                  key={asset.id}
                  asset={asset}
                  isSelected={selectedSet.has(asset.id)}
                  isInspected={inspectedAssetId === asset.id}
                  showSelectionCorner={preferences.showSelectionCorner}
                  shiftClick={preferences.shiftClick}
                  selecting={selecting}
                  persistentLibrary={w.persistentLibrary}
                  isWorkbench={c.module === 'workbench'}
                  instanceCount={instancesByAsset?.get(asset.id)?.length ?? 0}
                  onActivate={handleActivate}
                  onPreview={handlePreview}
                  onInspect={handleInspect}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                />
              ))}
              {listRange.bottomSpacer > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={colSpan} style={{ height: listRange.bottomSpacer }} className="border-0 p-0" />
                </tr>
              )}
            </Table.Body>
          </Table>
        ) : (
          <div className="relative w-full" style={{ height: gridRange.totalHeight }}>
            {Array.from({ length: gridRange.endRow - gridRange.startRow }, (_, idx) => {
              const rowIndex = gridRange.startRow + idx
              const rowAssets = assets.slice(rowIndex * columns, (rowIndex + 1) * columns)
              return (
                <div
                  key={rowIndex}
                  className="grid gap-x-4"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: GRID_TILE_HEIGHT,
                    transform: `translateY(${rowIndex * GRID_ROW_HEIGHT}px)`,
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  }}
                >
                  {rowAssets.map(asset => (
                    <AssetGridTile
                      key={asset.id}
                      asset={asset}
                      isSelected={selectedSet.has(asset.id)}
                      isInspected={inspectedAssetId === asset.id}
                      showSelectionCorner={preferences.showSelectionCorner}
                      shiftClick={preferences.shiftClick}
                      selecting={selecting}
                      persistentLibrary={w.persistentLibrary}
                      boardInstances={instancesByAsset?.get(asset.id)}
                      onActivate={handleActivate}
                      onPreview={handlePreview}
                      onInspect={handleInspect}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onLocate={handleLocate}
                    />
                  ))}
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

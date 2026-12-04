/**
 * [INPUT]: 依赖 shared/contracts 的 LibraryAsset、LibraryFolder、AssetFilters、Purpose、PaneContext 类型。
 * [OUTPUT]: 提供演示种子（seedBoards、seedContent）、画板类型、筛选计数与高性能多维度 visibleAssets 查询。
 * [POS]: 渲染层内存演示数据与通用素材过滤函数；桌面持久化素材复用同一可见性查询。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { defaultAssetFilters, type AssetFilters, type BoardSceneElement, type LibraryAsset, type LibraryBoard, type LibraryFolder, type PaneContext, type Purpose } from './contracts'

export type { Purpose }
export type DemoAsset = LibraryAsset
export type BoardItem = { id: string; type: 'image' | 'note' | 'text'; assetId?: string; text?: string; x: number; y: number; width: number; height: number }
export type DemoBoard = { id: string; name: string; description: string; items: BoardItem[]; elements?: BoardSceneElement[] }
export type DemoContent = { assets: LibraryAsset[]; folders: LibraryFolder[]; boards: DemoBoard[] }

export function projectBoardItems(elements: BoardSceneElement[]): BoardItem[] {
  const projected: BoardItem[] = []
  for (const el of elements) {
    if (el.isDeleted === true) continue
    const id = typeof el.id === 'string' ? el.id : ''
    const x = typeof el.x === 'number' ? el.x : 0
    const y = typeof el.y === 'number' ? el.y : 0
    const width = typeof el.width === 'number' ? el.width : 160
    const height = typeof el.height === 'number' ? el.height : 120
    if (el.type === 'image') {
      const custom = typeof el.customData === 'object' && el.customData !== null ? (el.customData as Record<string, unknown>) : null
      const assetId = typeof custom?.assetId === 'string' ? custom.assetId : typeof el.fileId === 'string' ? el.fileId : undefined
      if (id && assetId) projected.push({ id, type: 'image', assetId, x, y, width, height })
    } else if (el.type === 'text' && typeof el.text === 'string' && el.text.trim()) {
      projected.push({ id, type: 'note', text: el.text, x, y, width, height })
    }
  }
  return projected
}

export function fromLibraryBoards(boards: LibraryBoard[]): DemoBoard[] {
  return boards.map(board => ({
    id: board.id,
    name: board.name,
    description: board.description,
    elements: board.elements,
    items: projectBoardItems(board.elements),
  }))
}
const SEED_TIME = '2026-11-18T00:00:00.000Z'
export const folders: LibraryFolder[] = [
  { id: 'demo-folder-web', name: '个人网站', createdAt: SEED_TIME, updatedAt: SEED_TIME },
  { id: 'demo-folder-space', name: '空间与构图', createdAt: SEED_TIME, updatedAt: SEED_TIME },
  { id: 'demo-folder-material', name: '材质与色彩', createdAt: SEED_TIME, updatedAt: SEED_TIME },
]

export function seedBoards(): DemoBoard[] {
  return [
    { id: 'demo-board-website', name: '个人网站 · 视觉探索', description: '收集一点安静的秩序，给下一次设计留一条线索。', items: [
      { id: 'demo-item-arch', type: 'image', assetId: 'demo-asset-arch', x: 28, y: 40, width: 310, height: 207 },
      { id: 'demo-item-lamp', type: 'image', assetId: 'demo-asset-lamp', x: 370, y: 40, width: 250, height: 167 },
      { id: 'demo-item-note', type: 'note', text: '让内容先说话。\n留白、光线，以及一点恰好的秩序。', x: 370, y: 235, width: 250, height: 150 },
      { id: 'demo-item-ceramic', type: 'image', assetId: 'demo-asset-ceramic', x: 28, y: 280, width: 310, height: 207 },
      { id: 'demo-item-text', type: 'text', text: '关于安静的视觉语言', x: 28, y: -14, width: 400, height: 38 },
    ] },
    { id: 'demo-board-paper', name: '纸与空间', description: '材质、光影和日常物件。', items: [
      { id: 'demo-item-paper-pen', type: 'image', assetId: 'demo-asset-pen', x: 40, y: 40, width: 320, height: 240 },
      { id: 'demo-item-paper-note', type: 'note', text: '不急着分类，\n先留下让我停住的东西。', x: 400, y: 40, width: 240, height: 160 },
    ] },
  ]
}

export function seedContent(): DemoContent {
  const entries = [
    ['arch', '折叠的立面', '建筑 / 留白', 1100, 733], ['forest', '林间的路', '氛围 / 光线', 1100, 732],
    ['pen', '手写与笔尖', '字体 / 书写', 1100, 825], ['ceramic', '陶瓷静物', '材质 / 安静', 1100, 733],
    ['books', '环形书墙', '构图 / 节奏', 1100, 734], ['lamp', '灯与墙面', '色彩 / 留白', 1100, 736],
    ['plant', '植物与阴影', '静物 / 光线', 1100, 733], ['towers', '玻璃塔楼', '建筑 / 对比', 1100, 733],
    ['canyon', '岩层之间', '肌理 / 色彩', 1100, 733], ['desk', '工作的一角', '工作空间 / 秩序', 1100, 733],
    ['blueprint', '纸上空间', '手绘 / 空间', 1100, 733],
  ] as const
  const assets: LibraryAsset[] = entries.map(([key, name, tags, width, height], index) => ({
    id: `demo-asset-${key}`, name, image: `demo/${key}.jpg`, thumbnail: `demo/${key}.jpg`, format: 'JPEG', byteSize: 180_000, width, height,
    purposes: index % 4 === 0 ? ['reference', 'usable'] : index % 3 === 0 ? [] : ['reference'],
    tags: tags.split(' / '), folders: [folders[index % folders.length]!.id], inbox: index >= 7, trashedAt: null,
    source: '原型内嵌摄影 · Unsplash', rights: 'unknown', createdAt: SEED_TIME, updatedAt: SEED_TIME,
  }))
  return { assets, folders: structuredClone(folders), boards: seedBoards() }
}

export function countActiveAdvancedFilters(filters?: AssetFilters): number {
  if (!filters) return 0
  let count = 0
  if (filters.orientation !== 'all') count++
  if (filters.size !== 'all') count++
  if (filters.format !== 'all') count++
  if (filters.timeRange !== 'all') count++
  if (filters.untagged) count++
  if (filters.unfiled) count++
  return count
}

export function hasActiveFilters(context: Pick<PaneContext, 'query' | 'purpose' | 'filters'>): boolean {
  return Boolean(
    context.query ||
    context.purpose !== 'all' ||
    countActiveAdvancedFilters(context.filters) > 0 ||
    (context.filters?.sortBy ?? 'newest') !== 'newest',
  )
}

const DAY_MS = 86_400_000

function timeRangeCutoff(range: AssetFilters['timeRange'], nowMs: number): number | null {
  if (range === 'all') return null
  if (range === 'today') {
    const start = new Date(nowMs)
    start.setHours(0, 0, 0, 0)
    return start.getTime()
  }
  return nowMs - (range === '7d' ? 7 * DAY_MS : 30 * DAY_MS)
}

export function visibleAssets(content: DemoContent, context: PaneContext, nowMs = Date.now()): LibraryAsset[] {
  const used = context.module === 'workbench'
    ? new Set(content.boards.find(b => b.id === context.resourceId)?.items.flatMap(i => i.assetId ? [i.assetId] : []))
    : null
  const trimmedQuery = context.query.trim()
  const words = trimmedQuery ? trimmedQuery.normalize('NFC').toLocaleLowerCase().split(/\s+/).filter(Boolean) : []
  const folderNameById = words.length
    ? new Map((content.folders ?? folders).map(f => [f.id, f.name.normalize('NFC').toLocaleLowerCase()]))
    : null

  const filters = context.filters ?? defaultAssetFilters
  const targetFormat = filters.format !== 'all' ? filters.format.toUpperCase() : null
  const cutoff = timeRangeCutoff(filters.timeRange, nowMs)
  const checkOrientation = filters.orientation !== 'all'
  const checkSize = filters.size !== 'all'

  const matched = content.assets.filter(a => {
    const isTrashed = a.trashedAt !== null
    if (context.module === 'trash') {
      if (!isTrashed) return false
    } else if (isTrashed) {
      return false
    }
    if (used && !used.has(a.id)) return false
    if (context.module === 'inbox' && !a.inbox) return false
    if (context.module === 'library' && context.resourceId && !a.folders.includes(context.resourceId)) return false
    if (context.purpose === 'unclassified' && a.purposes.length) return false
    if (context.purpose !== 'all' && context.purpose !== 'unclassified' && !a.purposes.includes(context.purpose)) return false

    if (checkOrientation) {
      if (filters.orientation === 'landscape' && !(a.width > a.height && a.width > 0)) return false
      if (filters.orientation === 'portrait' && !(a.height > a.width && a.height > 0)) return false
      if (filters.orientation === 'square' && !(a.width > 0 && a.width === a.height)) return false
    }
    if (checkSize) {
      const maxEdge = Math.max(a.width, a.height)
      if (filters.size === 'small' && !(maxEdge > 0 && maxEdge < 800)) return false
      if (filters.size === 'medium' && !(maxEdge >= 800 && maxEdge < 2000)) return false
      if (filters.size === 'large' && !(maxEdge >= 2000)) return false
    }
    if (targetFormat && a.format.toUpperCase() !== targetFormat) return false
    if (cutoff !== null) {
      const ts = Date.parse(a.createdAt)
      if (!Number.isFinite(ts) || ts < cutoff) return false
    }
    if (filters.untagged && a.tags.length > 0) return false
    if (filters.unfiled && a.folders.length > 0) return false

    if (!words.length) return true

    const normalizedName = a.name.normalize('NFC').toLocaleLowerCase()
    const normalizedTags = a.tags.map(tag => tag.normalize('NFC').toLocaleLowerCase())
    return words.every(word => {
      if (word.startsWith('#')) {
        const targetTag = word.slice(1)
        return normalizedTags.some(tag => tag === targetTag)
      }
      if (normalizedName.includes(word)) return true
      if (normalizedTags.some(tag => tag.includes(word))) return true
      return a.folders.some(id => folderNameById?.get(id)?.includes(word) ?? false)
    })
  })

  if (filters.sortBy === 'newest') return matched
  const sorted = [...matched]
  if (filters.sortBy === 'oldest') sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  else if (filters.sortBy === 'name-asc') sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  else if (filters.sortBy === 'size-desc') sorted.sort((a, b) => b.byteSize - a.byteSize)
  else if (filters.sortBy === 'pixels-desc') sorted.sort((a, b) => b.width * b.height - a.width * a.height)
  return sorted
}

/**
 * [INPUT]: 固定离线演示资源；不读取用户素材。
 * [OUTPUT]: 演示素材、板与实例类型、种子函数及支持 #标签 精确筛选的集合查询。
 * [POS]: renderer 的会话内容；未来 AssetStore 不应复用此演示 schema。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export type Purpose = 'reference' | 'usable'
export type DemoAsset = { id: string; name: string; image: string; width: number; height: number; purposes: Purpose[]; tags: string[]; folders: string[]; inbox: boolean; source: string; rights: 'unknown' }
export type BoardItem = { id: string; type: 'image' | 'note' | 'text'; assetId?: string; text?: string; x: number; y: number; width: number; height: number }
export type DemoBoard = { id: string; name: string; description: string; items: BoardItem[] }
export type DemoContent = { assets: DemoAsset[]; boards: DemoBoard[] }
export const folders = [ { id: 'demo-folder-web', name: '个人网站', count: 5 }, { id: 'demo-folder-space', name: '空间与构图', count: 5 }, { id: 'demo-folder-material', name: '材质与色彩', count: 4 } ]

export function seedContent(): DemoContent {
  const entries = [
    ['arch', '折叠的立面', '建筑 / 留白', 1100, 733], ['forest', '林间的路', '氛围 / 光线', 1100, 732],
    ['pen', '手写与笔尖', '字体 / 书写', 1100, 825], ['ceramic', '陶瓷静物', '材质 / 安静', 1100, 733],
    ['books', '环形书墙', '构图 / 节奏', 1100, 734], ['lamp', '灯与墙面', '色彩 / 留白', 1100, 736],
    ['plant', '植物与阴影', '静物 / 光线', 1100, 733], ['towers', '玻璃塔楼', '建筑 / 对比', 1100, 733],
    ['canyon', '岩层之间', '肌理 / 色彩', 1100, 733], ['desk', '工作的一角', '工作空间 / 秩序', 1100, 733],
    ['blueprint', '纸上空间', '手绘 / 空间', 1100, 733],
  ] as const
  const assets: DemoAsset[] = entries.map(([key, name, tags, width, height], index) => ({
    id: `demo-asset-${key}`, name, image: `demo/${key}.jpg`, width, height,
    purposes: index % 4 === 0 ? ['reference', 'usable'] : index % 3 === 0 ? [] : ['reference'],
    tags: tags.split(' / '), folders: [folders[index % folders.length]!.id], inbox: index >= 7,
    source: '原型内嵌摄影 · Unsplash', rights: 'unknown',
  }))
  return { assets, boards: [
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
  ] }
}

export function visibleAssets(content: DemoContent, context: import('./contracts').PaneContext): DemoAsset[] {
  const board = content.boards.find(b => b.id === context.resourceId)
  const used = new Set(board?.items.flatMap(i => i.assetId ? [i.assetId] : []))
  const words = context.query.normalize('NFC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  return content.assets.filter(a => {
    if (context.module === 'workbench' && !used.has(a.id)) return false
    if (context.module === 'inbox' && !a.inbox) return false
    if (context.module === 'library' && context.resourceId && !a.folders.includes(context.resourceId)) return false
    if (context.purpose === 'unclassified' && a.purposes.length) return false
    if (context.purpose !== 'all' && context.purpose !== 'unclassified' && !a.purposes.includes(context.purpose)) return false
    const fields = [a.name, ...a.tags, ...a.folders.map(id => folders.find(f => f.id === id)?.name ?? '')].map(s => s.normalize('NFC').toLocaleLowerCase())
    return words.every(word => word.startsWith('#')
      ? a.tags.some(tag => tag.normalize('NFC').toLocaleLowerCase() === word.slice(1))
      : fields.some(field => field.includes(word)))
  })
}

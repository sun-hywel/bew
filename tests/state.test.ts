/**
 * [INPUT]: 纯会话、命令、演示数据与 schema。
 * [OUTPUT]: 独立会话/共享内容/资源历史、精确标签搜索、浏览偏好默认补齐和外来状态边界验证。
 * [POS]: 领域回归测试，不启动桌面或写用户数据。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { describe, expect, it } from 'vitest'
import { initialWorkspace, navigate, updateContext, toggleSplit, constrainWidth, dropContext, freshContext } from '../src/shared/workspace'
import { workspaceSchema, contextSchema, defaultInteraction, defaultAssetFilters } from '../src/shared/contracts'
import { contentReducer, insertAssets, type HistoryState } from '../src/shared/commands'
import { seedContent, visibleAssets } from '../src/shared/demo'
import { computeVirtualRange, gridColumnsForWidth } from '../src/renderer/src/hooks/useVirtualWindow'

describe('独立窗格会话', () => {
  it('导航返回恢复筛选、选择、滚动、相机；不污染另一栏', () => {
    let w = navigate(initialWorkspace(), 'left', 'library', null)
    w = updateContext(w, 'left', { query: '光线', selected: ['demo-asset-forest'], scroll: { grid: 290, list: 80, boards: 0 }, camera: { x: 20, y: 40, zoom: 1.2 } })
    const left = structuredClone(w.panes.left.current), right = structuredClone(w.panes.right)
    w = navigate(w, 'left', 'inbox'); w = navigate(w, 'left', 'library', null)
    expect(w.panes.left.current).toEqual(left); expect(w.panes.right).toEqual(right)
  })
  it('合并/窄窗保留休眠栏上下文，恢复时仍独立', () => {
    let w = toggleSplit(initialWorkspace(), 1000)
    w = updateContext(w, 'right', { query: '林间', view: 'list' })
    w = toggleSplit(w, 1000); expect(w.split).toBe(false)
    w = toggleSplit(w, 1000); expect(w.panes.right.current.query).toBe('林间')
    w = constrainWidth(w, 600); expect(w.split).toBe(false); expect(w.panes.right.current.view).toBe('list')
    expect(toggleSplit(w, 600).split).toBe(false)
    expect(constrainWidth({ ...w, ratio: .25 }, 700).ratio).toBeGreaterThan(.45)
  })
  it('拖到当前侧边缘时把原上下文留到另一栏', () => {
    const w = dropContext(initialWorkspace(), 'left', freshContext('inbox'))
    expect(w.split).toBe(true); expect(w.panes.left.current.module).toBe('inbox'); expect(w.panes.right.current.module).toBe('workbench')
  })
})

describe('共享内容与资源域历史', () => {
  it('同一 asset 重复加入产生不同实例；网格去重且不包括便签', () => {
    const original = seedContent(), board = original.boards[0]!.id, asset = original.assets[0]!.id
    let next = insertAssets(original, board, [asset, asset])
    expect(new Set(next.boards[0]!.items.map(i => i.id)).size).toBe(next.boards[0]!.items.length)
    expect(next.boards[0]!.items.filter(i => i.assetId === asset)).toHaveLength(3)
    expect(visibleAssets(next, freshContext('workbench', board))).toHaveLength(3)
    expect(next.assets).toEqual(original.assets)
  })
  it('板域共享历史；撤销一块板不改变另一板和整理历史；新命令清本域 redo', () => {
    let s: HistoryState = { content: seedContent(), histories: {} }
    const a = s.content.boards[0]!.id, b = s.content.boards[1]!.id, asset = s.content.assets[0]!.id
    s = contentReducer(s, { type: 'commit', domain: a, content: insertAssets(s.content, a, [asset]) })
    s = contentReducer(s, { type: 'commit', domain: b, content: insertAssets(s.content, b, [asset]) })
    const boardB = structuredClone(s.content.boards[1])
    s = contentReducer(s, { type: 'commit', domain: 'library', content: { ...s.content, assets: s.content.assets.map(x => ({ ...x, name: `${x.name}改`, purposes: [] })) } })
    expect(s.content.assets.map(x => x.inbox)).toEqual(seedContent().assets.map(x => x.inbox))
    s = contentReducer(s, { type: 'undo', domain: a }); expect(s.content.boards[0]!.items).toHaveLength(5)
    expect(s.content.boards[1]).toEqual(boardB); expect(s.content.assets[0]!.name).toContain('改')
    s = contentReducer(s, { type: 'commit', domain: a, content: insertAssets(s.content, a, [asset]) })
    expect(s.histories[a]!.future).toHaveLength(0); expect(s.histories.library!.past).toHaveLength(1)
  })
  it('搜索每词都匹配字段；用途可重叠；inbox 与库共享身份', () => {
    const content = seedContent(), c = freshContext('library')
    expect(visibleAssets(content, { ...c, query: '林间 光线' }).map(a => a.id)).toEqual(['demo-asset-forest'])
    const both = content.assets[0]!.id
    for (const purpose of ['reference', 'usable'] as const) expect(visibleAssets(content, { ...c, purpose }).map(a => a.id)).toContain(both)
    expect(visibleAssets(content, freshContext('inbox')).every(a => content.assets.includes(a))).toBe(true)
  })
  it('#标签只匹配标签本身，支持组合关键词且不修改素材', () => {
    const content = seedContent(), before = structuredClone(content)
    content.assets[0]!.name = '名字含光线但标签不含'
    expect(visibleAssets(content, { ...freshContext('library'), query: '#光线' }).map(a => a.id)).toEqual(['demo-asset-forest', 'demo-asset-plant'])
    expect(visibleAssets(content, { ...freshContext('library'), query: '#光线 植物' }).map(a => a.id)).toEqual(['demo-asset-plant'])
    expect(visibleAssets(content, { ...freshContext('library'), query: '#光' })).toEqual([])
    expect(content.assets.slice(1)).toEqual(before.assets.slice(1))
  })
  it('高级筛选支持比例、尺寸、格式、时间、无标签/未归类与排序', () => {
    const content = seedContent()
    const now = Date.parse('2026-12-04T12:00:00.000Z')
    content.assets[0] = { ...content.assets[0]!, width: 2400, height: 1600, format: 'PNG', byteSize: 900_000, tags: [], folders: [], createdAt: '2026-12-04T08:00:00.000Z' }
    content.assets[1] = { ...content.assets[1]!, width: 400, height: 700, format: 'WEBP', byteSize: 120_000, createdAt: '2026-12-01T08:00:00.000Z' }
    content.assets[2] = { ...content.assets[2]!, width: 1000, height: 1000, format: 'JPEG', byteSize: 400_000, createdAt: '2026-11-10T08:00:00.000Z' }

    const base = freshContext('library')
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, orientation: 'portrait' } }, now).map(a => a.id)).toEqual([content.assets[1]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, orientation: 'square' } }, now).map(a => a.id)).toEqual([content.assets[2]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, size: 'large' } }, now).map(a => a.id)).toEqual([content.assets[0]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, size: 'small' } }, now).map(a => a.id)).toEqual([content.assets[1]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, format: 'WEBP' } }, now).map(a => a.id)).toEqual([content.assets[1]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, timeRange: 'today' } }, now).map(a => a.id)).toEqual([content.assets[0]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, timeRange: '7d' } }, now).map(a => a.id)).toEqual([content.assets[0]!.id, content.assets[1]!.id])
    expect(visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, untagged: true, unfiled: true } }, now).map(a => a.id)).toEqual([content.assets[0]!.id])

    const byPixels = visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, sortBy: 'pixels-desc' } }, now)
    expect(byPixels[0]!.id).toBe(content.assets[0]!.id)
    const bySize = visibleAssets(content, { ...base, filters: { ...defaultAssetFilters, sortBy: 'size-desc' } }, now)
    expect(bySize[0]!.id).toBe(content.assets[0]!.id)
  })
})

describe('虚拟窗口计算', () => {
  it('按宽度映射列数并准确裁剪 0 行、少量行与 5000 行视口窗口', () => {
    expect(gridColumnsForWidth(400)).toBe(2)
    expect(gridColumnsForWidth(540)).toBe(3)
    expect(gridColumnsForWidth(800)).toBe(4)
    expect(gridColumnsForWidth(1100)).toBe(5)

    expect(computeVirtualRange({ totalRows: 0, rowHeight: 246, scrollTop: 0, viewportHeight: 800, overscan: 3 }))
      .toEqual({ startRow: 0, endRow: 0, totalHeight: 0, offsetTop: 0, bottomSpacer: 0 })

    const small = computeVirtualRange({ totalRows: 3, rowHeight: 246, scrollTop: 0, viewportHeight: 900, overscan: 2 })
    expect(small).toEqual({ startRow: 0, endRow: 3, totalHeight: 738, offsetTop: 0, bottomSpacer: 0 })

    const large = computeVirtualRange({ totalRows: 5000, rowHeight: 246, scrollTop: 246 * 100, viewportHeight: 738, overscan: 2 })
    expect(large.startRow).toBe(98)
    expect(large.endRow).toBe(105)
    expect(large.totalHeight).toBe(5000 * 246)
    expect(large.offsetTop).toBe(98 * 246)
    expect(large.bottomSpacer).toBe((5000 - 105) * 246)
  })
})

describe('外来工作空间契约', () => {
  it('旧 v1 补齐浏览和筛选默认值，拒绝无效偏好且初始对象互不污染', () => {
    const { interaction, ...legacy } = initialWorkspace()
    const legacyLeftWithoutFilters = { ...legacy.panes.left.current } as Record<string, unknown>
    delete legacyLeftWithoutFilters.filters
    const parsedLegacy = workspaceSchema.parse({
      ...legacy,
      panes: {
        ...legacy.panes,
        left: { ...legacy.panes.left, current: legacyLeftWithoutFilters },
      },
    })
    expect(parsedLegacy.interaction).toEqual(defaultInteraction)
    expect(parsedLegacy.panes.left.current.filters).toEqual(defaultAssetFilters)
    expect(defaultInteraction.singleClick).toBe('preview')
    expect(workspaceSchema.parse({ ...legacy, interaction: { selectionClick: 'toggle' } }).interaction).toEqual(defaultInteraction)
    expect(workspaceSchema.parse({ ...legacy, interaction: { singleClick: 'select' } }).interaction).toEqual({ ...defaultInteraction, singleClick: 'select' })
    for (const invalid of [{ singleClick: 'open' }, { shiftClick: 'yes' }, { unknown: true }]) {
      expect(workspaceSchema.safeParse({ ...legacy, interaction: invalid }).success).toBe(false)
    }
    expect(contextSchema.safeParse({ ...freshContext('library'), filters: { ...defaultAssetFilters, orientation: 'diagonal' } }).success).toBe(false)
    interaction.commandClick = false
    expect(initialWorkspace().interaction.commandClick).toBe(true)
  })
  it('拒绝路径、额外字段、高版本、非有限数和不兼容视图', () => {
    expect(workspaceSchema.safeParse(initialWorkspace()).success).toBe(true)
    for (const patch of [{ formatVersion: 2 }, { path: '/etc/passwd' }, { ratio: Infinity }]) expect(workspaceSchema.safeParse({ ...initialWorkspace(), ...patch }).success).toBe(false)
    expect(contextSchema.safeParse({ ...freshContext('library'), resourceId: '../../secret' }).success).toBe(false)
    expect(contextSchema.safeParse({ ...freshContext('inbox'), view: 'canvas' }).success).toBe(false)
  })
})

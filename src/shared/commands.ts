/**
 * [INPUT]: demo 的共享内容与稳定实例 ID。
 * [OUTPUT]: 按 boardId / library 域隔离的会话历史；素材插入与取下。
 * [POS]: 演示命令层，导航与选择不进入历史，不触碰文件持久化。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { BoardItem, DemoBoard, DemoContent } from './demo'

export type HistoryState = { content: DemoContent; histories: Record<string, { past: Slice[]; future: Slice[] }> }
export type ContentAction = { type: 'commit'; domain: string; content: DemoContent } | { type: 'undo' | 'redo'; domain: string } | { type: 'add-board'; board: DemoBoard }
type Slice = DemoContent['assets'] | DemoContent['boards'][number]
const slice = (c: DemoContent, domain: string): Slice | undefined => domain === 'library' ? c.assets : c.boards.find(b => b.id === domain)
const replace = (c: DemoContent, domain: string, value: Slice): DemoContent => domain === 'library'
  ? { ...c, assets: value as DemoContent['assets'] }
  : { ...c, boards: c.boards.map(b => b.id === domain ? value as DemoContent['boards'][number] : b) }

export function contentReducer(state: HistoryState, action: ContentAction): HistoryState {
  if (action.type === 'add-board') return { ...state, content: { ...state.content, boards: [...state.content.boards, action.board] } }
  const history = state.histories[action.domain] ?? { past: [], future: [] }
  const current = slice(state.content, action.domain)
  if (!current) return state
  if (action.type === 'commit') {
    const next = slice(action.content, action.domain)
    if (!next || JSON.stringify(next) === JSON.stringify(current)) return state
    return { content: replace(state.content, action.domain, next), histories: { ...state.histories, [action.domain]: { past: [...history.past.slice(-49), structuredClone(current)], future: [] } } }
  }
  const from = action.type === 'undo' ? history.past : history.future
  const value = from.at(-1) as Slice | undefined
  if (!value) return state
  const nextHistory = action.type === 'undo'
    ? { past: from.slice(0, -1), future: [...history.future, structuredClone(current)] }
    : { past: [...history.past, structuredClone(current)], future: from.slice(0, -1) }
  return { content: replace(state.content, action.domain, value), histories: { ...state.histories, [action.domain]: nextHistory } }
}

export function insertAssets(content: DemoContent, boardId: string, assetIds: string[], x = 40, y = 40): DemoContent {
  if (!content.boards.some(b => b.id === boardId) || assetIds.some(id => !content.assets.some(a => a.id === id))) return content
  const items: BoardItem[] = assetIds.map((assetId, index) => {
    const asset = content.assets.find(a => a.id === assetId)!
    return { id: `demo-item-${crypto.randomUUID()}`, type: 'image', assetId, x: x + index % 3 * 184, y: y + Math.floor(index / 3) * 220, width: 160, height: 160 * asset.height / asset.width }
  })
  return { ...content, boards: content.boards.map(b => b.id === boardId ? { ...b, items: [...b.items, ...items] } : b) }
}

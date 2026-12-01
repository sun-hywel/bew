/**
 * [INPUT]: 依赖 shared/contracts 的 LibraryFolder、PaneContext 与 shared/demo 的 DemoBoard。
 * [OUTPUT]: 提供 PURPOSE_LABELS、SMART_FOLDER_ITEMS 与 describeContextTitle。
 * [POS]: renderer 统一的导航与窗格上下文文案映射层；被 Pane、TabBar、AssetView、Sidebar 与 useLibraryActions 共用。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { LibraryFolder, PaneContext } from '../../../shared/contracts'
import type { DemoBoard } from '../../../shared/demo'

export const PURPOSE_LABELS = {
  all: '全部素材',
  reference: '参考素材',
  usable: '可用素材',
  unclassified: '未分类用途',
} as const

export const PURPOSE_SHORT_LABELS = {
  all: '全部用途',
  reference: '参考',
  usable: '可用',
  unclassified: '未分类',
} as const

export const SMART_FOLDER_ITEMS = [
  { name: PURPOSE_LABELS.reference, purpose: 'reference' },
  { name: PURPOSE_LABELS.usable, purpose: 'usable' },
  { name: PURPOSE_LABELS.unclassified, purpose: 'unclassified' },
] as const

export function describeContextTitle(
  context: PaneContext,
  boards: DemoBoard[],
  folders: LibraryFolder[],
  options?: { tagPrefix?: boolean },
): string {
  if (context.module === 'workbench') {
    if (context.resourceId) {
      return boards.find(board => board.id === context.resourceId)?.name ?? '画板'
    }
    return '工作台'
  }
  if (context.module === 'inbox') return '待整理'
  if (context.module === 'trash') return '回收站'
  if (context.resourceId) {
    return folders.find(folder => folder.id === context.resourceId)?.name ?? '文件夹'
  }
  if (context.query.startsWith('#')) {
    const tag = context.query.slice(1)
    return options?.tagPrefix === false ? tag : `标签 · ${tag}`
  }
  return PURPOSE_LABELS[context.purpose]
}

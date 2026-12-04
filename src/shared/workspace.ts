/**
 * [INPUT]: 依赖 shared/contracts 的窗格与工作空间类型及 defaultInteraction。
 * [OUTPUT]: 提供 MIN_PANE_WIDTH、SPLITTER_WIDTH、MIN_SPLIT_WIDTH 及会话初始化、导航、视图切换、分栏与宽度约束纯函数。
 * [POS]: 工作区会话状态唯一转移入口；不修改素材或画板内容。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ModuleId, PaneContext, PaneId, ViewId, Workspace } from './contracts'
import { defaultAssetFilters, defaultInteraction } from './contracts'

export const MIN_PANE_WIDTH = 320
export const SPLITTER_WIDTH = 8
export const MIN_SPLIT_WIDTH = MIN_PANE_WIDTH * 2 + SPLITTER_WIDTH
export const otherPane = (id: PaneId): PaneId => id === 'left' ? 'right' : 'left'
export const contextKey = (c: Pick<PaneContext, 'module' | 'resourceId'>) => `${c.module}:${c.resourceId ?? 'home'}`

export function freshContext(module: ModuleId, resourceId: string | null = null): PaneContext {
  return { module, resourceId, view: module === 'workbench' ? resourceId ? 'canvas' : 'boards' : 'grid', query: '', purpose: 'all', filters: { ...defaultAssetFilters }, selected: [], scroll: { grid: 0, list: 0, boards: 0 }, camera: { x: 36, y: 40, zoom: 0.72 } }
}

export function initialWorkspace(): Workspace {
  return { formatVersion: 1, theme: 'light', split: false, ratio: 0.5, activePane: 'left', interaction: { ...defaultInteraction }, panes: {
    left: { current: freshContext('workbench'), recent: {} },
    right: { current: freshContext('library'), recent: {} },
  } }
}

export function updateContext(w: Workspace, id: PaneId, patch: Partial<PaneContext>): Workspace {
  const pane = w.panes[id]
  const current = { ...pane.current, ...patch }
  return { ...w, panes: { ...w.panes, [id]: { ...pane, current } } }
}

export function navigate(w: Workspace, id: PaneId, module: ModuleId, resourceId?: string | null): Workspace {
  const pane = w.panes[id]
  const recent = { ...pane.recent, [contextKey(pane.current)]: pane.current }
  const previous = resourceId === undefined
    ? Object.values(recent).reverse().find(c => c.module === module)
    : recent[contextKey({ module, resourceId })]
  const current = previous ?? freshContext(module, resourceId ?? null)
  return { ...w, panes: { ...w.panes, [id]: { current, recent: Object.fromEntries(Object.entries(recent).slice(-80)) } } }
}

export function changeView(w: Workspace, id: PaneId, view: ViewId, selected: string[]): Workspace {
  return updateContext(w, id, { view, selected })
}

export function toggleSplit(w: Workspace, availableWidth: number): Workspace {
  if (w.split) return { ...w, split: false }
  return availableWidth >= MIN_SPLIT_WIDTH ? { ...w, split: true } : w
}

export function constrainWidth(w: Workspace, width: number): Workspace {
  if (width < MIN_SPLIT_WIDTH) return w.split ? { ...w, split: false } : w
  const min = Math.max(0.25, MIN_PANE_WIDTH / (width - SPLITTER_WIDTH))
  const ratio = Math.min(1 - min, Math.max(min, w.ratio))
  return ratio === w.ratio ? w : { ...w, ratio }
}

export function dropContext(w: Workspace, side: PaneId, context: PaneContext): Workspace {
  let next = w
  if (!w.split && side === w.activePane) {
    const other = otherPane(side)
    next = { ...w, panes: { ...w.panes, [other]: structuredClone(w.panes[w.activePane]) } }
  }
  const pane = next.panes[side]
  next = { ...next, panes: { ...next.panes, [side]: { ...pane, recent: Object.fromEntries(Object.entries({ ...pane.recent, [contextKey(pane.current)]: pane.current }).slice(-80)) } } }
  next = updateContext(next, side, structuredClone(context))
  return { ...next, split: true, activePane: side }
}

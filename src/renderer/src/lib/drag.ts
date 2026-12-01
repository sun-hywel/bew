/**
 * [INPUT]: 依赖 React DragEvent 与 shared/contracts 的 PaneContext、PaneId 类型。
 * [OUTPUT]: 提供 NAV_DRAG、ASSET_DRAG、parseAssetDrag、dragContext、canAcceptAssetDrop 及源窗格拖放追踪器。
 * [POS]: renderer 唯一拖放协议层；供 Sidebar、AssetView、Canvas、TabBar、PaneToolbar 与 useSplitDrop 共用，消除对 UI 组件的反向依赖。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { DragEvent } from 'react'
import type { PaneContext, PaneId } from '../../../shared/contracts'

export const NAV_DRAG = 'application/x-workbench-context'
export const ASSET_DRAG = 'application/x-workbench-assets'

const MAX_ASSET_DRAG_BYTES = 16_000
const MAX_ASSET_DRAG_ITEMS = 128

let activeAssetDragSourcePane: PaneId | null = null

export function setAssetDragSourcePane(pane: PaneId | null): void {
  activeAssetDragSourcePane = pane
}

export function getAssetDragSourcePane(): PaneId | null {
  return activeAssetDragSourcePane
}

export function parseAssetDrag(event: DragEvent): string[] | null {
  try {
    const raw = event.dataTransfer.getData(ASSET_DRAG)
    if (!raw || raw.length > MAX_ASSET_DRAG_BYTES) return null
    const ids: unknown = JSON.parse(raw)
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_ASSET_DRAG_ITEMS || ids.some(id => typeof id !== 'string')) return null
    return ids
  } catch {
    return null
  }
}

export function dragContext(event: DragEvent, context: PaneContext): void {
  const source = event.currentTarget as HTMLElement
  const label = source.dataset.dragLabel || source.textContent?.trim() || '所选视图'
  event.dataTransfer.setData(NAV_DRAG, JSON.stringify(context))
  event.dataTransfer.setData('text/plain', label)
  event.dataTransfer.effectAllowed = 'copy'
  const ghost = document.createElement('div')
  ghost.className = 'split-drag-ghost'
  ghost.textContent = label
  document.body.append(ghost)
  event.dataTransfer.setDragImage(ghost, 20, 18)
  requestAnimationFrame(() => ghost.remove())
}

export function canAcceptAssetDrop(context: PaneContext): boolean {
  if (context.module === 'inbox' || context.module === 'trash') return true
  if (context.module === 'workbench') return context.resourceId !== null
  return context.resourceId !== null || context.query.startsWith('#') || context.purpose !== 'all'
}

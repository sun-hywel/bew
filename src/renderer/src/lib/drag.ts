/**
 * [INPUT]: 依赖 React DragEvent 与 shared/contracts 的 PaneContext、PaneId 类型。
 * [OUTPUT]: 提供 NAV_DRAG、ASSET_DRAG、parseAssetDrag、dragContext、attachAssetDragGhost、canAcceptAssetDrop 及源窗格拖放追踪器。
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

function mountDragGhost(event: DragEvent, ghost: HTMLElement, offsetX = 18, offsetY = 18): void {
  ghost.style.position = 'fixed'
  ghost.style.top = '0'
  ghost.style.left = '0'
  ghost.style.zIndex = '-1'
  ghost.style.pointerEvents = 'none'
  document.body.append(ghost)
  event.dataTransfer.setDragImage(ghost, offsetX, offsetY)
  requestAnimationFrame(() => ghost.remove())
}

export function dragContext(event: DragEvent, context: PaneContext): void {
  const source = event.currentTarget as HTMLElement
  const label = source.dataset.dragLabel || source.textContent?.trim() || '所选视图'
  event.dataTransfer.setData(NAV_DRAG, JSON.stringify(context))
  event.dataTransfer.setData('text/plain', label)
  event.dataTransfer.effectAllowed = 'copy'
  const ghost = document.createElement('div')
  ghost.className = 'inline-flex items-center gap-2 rounded-lg border border-kumo-line bg-kumo-base px-3 py-1.5 text-xs font-medium text-kumo-strong shadow-lg'
  const dot = document.createElement('span')
  dot.className = 'size-2 shrink-0 rounded-full bg-kumo-brand'
  const text = document.createElement('span')
  text.textContent = label
  ghost.append(dot, text)
  mountDragGhost(event, ghost, 18, 16)
}

export function attachAssetDragGhost(event: DragEvent, label: string, count: number, thumbnail?: string): void {
  const ghost = document.createElement('div')
  ghost.className = 'inline-flex max-w-[240px] items-center gap-2 rounded-lg border border-kumo-line bg-kumo-base p-1.5 pr-3 text-xs font-medium text-kumo-strong shadow-lg'
  if (thumbnail) {
    const img = document.createElement('img')
    img.src = thumbnail
    img.alt = ''
    img.className = 'size-8 shrink-0 rounded object-cover'
    ghost.append(img)
  }
  const text = document.createElement('span')
  text.className = 'truncate'
  text.textContent = count > 1 ? `${label} 等 ${count} 项` : label
  ghost.append(text)
  mountDragGhost(event, ghost, 20, 20)
}

export function canAcceptAssetDrop(context: PaneContext): boolean {
  if (context.module === 'inbox' || context.module === 'trash') return true
  if (context.module === 'workbench') return context.resourceId !== null
  return context.resourceId !== null || context.query.startsWith('#') || context.purpose !== 'all'
}

export function isExternalFileDrag(event: { dataTransfer: DataTransfer }): boolean {
  return (
    event.dataTransfer.types.includes('Files') &&
    !event.dataTransfer.types.includes(ASSET_DRAG) &&
    !event.dataTransfer.types.includes(NAV_DRAG)
  )
}

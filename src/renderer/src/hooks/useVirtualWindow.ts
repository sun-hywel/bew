/**
 * [INPUT]: 依赖 React hooks 与滚动容器 RefObject；无外部第三方虚拟滚动依赖。
 * [OUTPUT]: 提供 GRID_ROW_HEIGHT、GRID_TILE_HEIGHT、LIST_ROW_HEIGHT、gridColumnsForWidth、computeVirtualRange 与 useVirtualWindow Hook。
 * [POS]: 渲染层虚拟窗口计算与节流滚动持久化；避免在 scroll 事件中触发全应用重渲染或磁盘写入。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export const GRID_ROW_HEIGHT = 246
export const GRID_TILE_HEIGHT = 226
export const LIST_ROW_HEIGHT = 56

export function gridColumnsForWidth(width: number): number {
  if (width >= 1100) return 5
  if (width >= 800) return 4
  if (width >= 540) return 3
  return 2
}

export type VirtualRangeParams = {
  totalRows: number
  rowHeight: number
  scrollTop: number
  viewportHeight: number
  overscan: number
}

export type VirtualRange = {
  startRow: number
  endRow: number
  totalHeight: number
  offsetTop: number
  bottomSpacer: number
}

export function computeVirtualRange(params: VirtualRangeParams): VirtualRange {
  const { totalRows, rowHeight, scrollTop, viewportHeight, overscan } = params
  if (totalRows <= 0 || rowHeight <= 0) {
    return { startRow: 0, endRow: 0, totalHeight: 0, offsetTop: 0, bottomSpacer: 0 }
  }
  const totalHeight = totalRows * rowHeight
  const clampedScroll = Math.max(0, scrollTop)
  const safeViewport = Math.max(1, viewportHeight)
  const visibleStart = Math.floor(clampedScroll / rowHeight)
  const visibleEnd = Math.ceil((clampedScroll + safeViewport) / rowHeight)
  const startRow = Math.max(0, Math.min(totalRows, visibleStart - overscan))
  const endRow = Math.max(startRow, Math.min(totalRows, visibleEnd + overscan))
  const offsetTop = startRow * rowHeight
  const bottomSpacer = Math.max(0, totalHeight - endRow * rowHeight)
  return { startRow, endRow, totalHeight, offsetTop, bottomSpacer }
}

export function useVirtualWindow(
  scrollerRef: RefObject<HTMLDivElement | null>,
  options: {
    initialScrollTop: number
    resetKey: string
    onScrollCommit: (scrollTop: number) => void
  },
) {
  const { initialScrollTop, resetKey, onScrollCommit } = options
  const [scrollTop, setScrollTop] = useState(initialScrollTop)
  const [viewport, setViewport] = useState({ width: 800, height: 900 })

  const onScrollCommitRef = useRef(onScrollCommit)
  onScrollCommitRef.current = onScrollCommit
  const rafRef = useRef<number | null>(null)
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestScrollTopRef = useRef(initialScrollTop)

  useLayoutEffect(() => {
    const node = scrollerRef.current
    if (!node) return
    const update = () => {
      const width = node.clientWidth || 800
      const height = node.clientHeight || 900
      setViewport(prev => (prev.width === width && prev.height === height ? prev : { width, height }))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [scrollerRef])

  useLayoutEffect(() => {
    const node = scrollerRef.current
    if (node) {
      node.scrollTop = initialScrollTop
      setViewport({
        width: node.clientWidth || 800,
        height: node.clientHeight || 900,
      })
    }
    latestScrollTopRef.current = initialScrollTop
    setScrollTop(initialScrollTop)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (commitTimerRef.current !== null) {
        clearTimeout(commitTimerRef.current)
        commitTimerRef.current = null
      }
    }
  }, [resetKey, scrollerRef])

  const handleScroll = useCallback(() => {
    const node = scrollerRef.current
    if (!node) return
    const current = node.scrollTop
    latestScrollTopRef.current = current

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        setScrollTop(latestScrollTopRef.current)
      })
    }

    if (commitTimerRef.current !== null) {
      clearTimeout(commitTimerRef.current)
    }
    commitTimerRef.current = setTimeout(() => {
      commitTimerRef.current = null
      onScrollCommitRef.current(latestScrollTopRef.current)
    }, 150)
  }, [scrollerRef])

  return {
    scrollTop,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    handleScroll,
  }
}

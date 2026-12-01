/**
 * [INPUT]: 依赖 shared/contracts、shared/workspace 的 MIN_SPLIT_WIDTH 与 lib/drag 的 NAV_DRAG。
 * [OUTPUT]: 提供 useSplitDrop 的左右吸附预览、窄窗反馈、取消及松手提交处理器。
 * [POS]: 仅维护拖动临时状态；离开、取消和中心松手不修改会话或内容。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState, type DragEvent, type RefObject } from 'react'
import { contextSchema, type PaneId } from '../../../shared/contracts'
import { MIN_SPLIT_WIDTH } from '../../../shared/workspace'
import { NAV_DRAG } from '../lib/drag'
import type { Workbench } from './useWorkbench'

export { MIN_SPLIT_WIDTH }
const empty = { label: '', side: null as PaneId | null, inside: false }
export function useSplitDrop(region: RefObject<HTMLDivElement | null>, w: Workbench) {
  const [preview, setPreview] = useState(empty)
  const cancelled = useRef(false), activeDrag = useRef(false)
  const reset = () => setPreview(empty)
  useEffect(() => {
    function start(event: globalThis.DragEvent) {
      cancelled.current = false
      if (!event.dataTransfer?.types.includes(NAV_DRAG)) return
      activeDrag.current = true
      setPreview({ ...empty, label: event.dataTransfer.getData('text/plain').slice(0, 160) || '所选视图' })
    }
    function cancel(event: KeyboardEvent) {
      if (event.key === 'Escape' && activeDrag.current) {
        event.preventDefault(); event.stopImmediatePropagation()
        cancelled.current = true; activeDrag.current = false; setPreview(empty)
      }
    }
    const end = () => { activeDrag.current = false; setPreview(empty) }
    document.addEventListener('dragstart', start)
    window.addEventListener('dragend', end)
    window.addEventListener('drop', end)
    window.addEventListener('keydown', cancel, true)
    window.addEventListener('blur', end)
    return () => {
      document.removeEventListener('dragstart', start)
      window.removeEventListener('dragend', end)
      window.removeEventListener('drop', end)
      window.removeEventListener('keydown', cancel, true)
      window.removeEventListener('blur', end)
    }
  }, [])
  const blocked = w.width < MIN_SPLIT_WIDTH
  function over(event: DragEvent) {
    if (cancelled.current || w.overlay || !event.dataTransfer.types.includes(NAV_DRAG)) return
    event.preventDefault(); activeDrag.current = true
    const rect = region.current!.getBoundingClientRect(), x = event.clientX - rect.left
    const edge = Math.min(180, rect.width * .28)
    const side = blocked ? null : x < edge ? 'left' : x > rect.width - edge ? 'right' : null
    event.dataTransfer.dropEffect = side ? 'copy' : 'none'
    setPreview(previous => previous.inside && previous.side === side ? previous : { label: previous.label || '所选视图', inside: true, side })
  }
  function leave(event: DragEvent) {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
      setPreview(previous => previous.inside ? { ...previous, inside: false, side: null } : previous)
    }
  }
  function drop(event: DragEvent, side: PaneId | null) {
    if (!event.dataTransfer.types.includes(NAV_DRAG)) return
    event.preventDefault(); event.stopPropagation(); reset()
    if (cancelled.current || w.overlay) return
    if (blocked) { w.setNotice(`内容区至少需要 ${MIN_SPLIT_WIDTH}px 才能分屏，请先加宽窗口`); return }
    if (!side) return
    try {
      const raw = event.dataTransfer.getData(NAV_DRAG)
      if (raw.length > 64_000) throw new Error('size')
      w.dropNavigation(side, contextSchema.parse(JSON.parse(raw)))
    } catch { w.setNotice('未识别的导航内容，布局保持不变') }
  }
  return { preview, blocked, over, leave, drop }
}

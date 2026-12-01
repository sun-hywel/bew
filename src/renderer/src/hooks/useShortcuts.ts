/**
 * [INPUT]: 工作区业务命令与浏览器焦点/键盘状态。
 * [OUTPUT]: 内容域快捷键路由 hook，集合 Escape 退出选择。
 * [POS]: 全局键盘边界；输入、IME、按钮原生 Space、预览与其他辅助层先消费事件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef } from 'react'
import type { Workbench } from './useWorkbench'
export function useShortcuts(workbench: Workbench): void {
  const ref = useRef(workbench); ref.current = workbench
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const w = ref.current
      if (event.defaultPrevented || event.isComposing) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable="true"],[role="menu"],[role="dialog"]')) return
      if (w.overlay) return
      const pane = w.workspace.activePane, c = w.workspace.panes[pane].current
      const meta = event.metaKey || event.ctrlKey
      if (meta && event.key.toLowerCase() === 'k') { event.preventDefault(); w.openOverlay({ kind: 'search', pane }); return }
      if (meta && event.key.toLowerCase() === 'z') { event.preventDefault(); w.history(event.shiftKey ? 'redo' : 'undo', target instanceof HTMLElement && target.closest('[data-history-domain=library]') ? 'library' : undefined); return }
      if (event.key === 'Escape') {
        if (w.editor) w.finishEditor(true)
        else if (w.inspector) w.setInspector(false)
        else if (c.view !== 'canvas' && c.selected.length) { event.preventDefault(); w.patchPane(pane, { selected: [] }) }
        return
      }
      if (event.key === ' ' && c.view !== 'canvas' && c.selected[0] && !(target instanceof HTMLElement && target.closest('button,[role="button"]'))) { event.preventDefault(); w.preview(pane, c.selected[0]); return }
      if (c.module !== 'workbench' || c.view !== 'canvas') return
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); w.removeSelected(pane) }
      if (!meta && ['n', 't'].includes(event.key.toLowerCase())) { event.preventDefault(); w.createNote(pane, event.key.toLowerCase() === 'n' ? 'note' : 'text') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

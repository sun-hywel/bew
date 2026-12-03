/**
 * [INPUT]: 工作区业务命令与浏览器焦点/键盘/剪贴板状态。
 * [OUTPUT]: 内容域快捷键路由与全局图片粘贴入库 hook。
 * [POS]: 全局键盘与剪贴板边界；输入、IME、白板、按钮原生 Space、预览与其他辅助层先消费事件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef } from 'react'
import type { Workbench } from './useWorkbench'

export function useShortcuts(workbench: Workbench): void {
  const ref = useRef(workbench)
  ref.current = workbench
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const w = ref.current
      if (event.defaultPrevented || event.isComposing) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable="true"],[role="menu"],[role="dialog"]')) return
      if (w.overlay) return
      const pane = w.workspace.activePane
      const c = w.workspace.panes[pane].current
      const meta = event.metaKey || event.ctrlKey
      if (meta && event.key.toLowerCase() === 'k') { event.preventDefault(); w.openOverlay({ kind: 'search', pane }); return }
      if (c.module === 'workbench' && c.view === 'canvas') {
        if (event.key === 'Escape' && w.inspector) w.setInspector(false)
        return
      }
      if (meta && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        w.history(event.shiftKey ? 'redo' : 'undo', target instanceof HTMLElement && target.closest('[data-history-domain=library]') ? 'library' : undefined)
        return
      }
      if (event.key === 'Escape') {
        if (w.editor) w.finishEditor(true)
        else if (w.inspector) w.setInspector(false)
        else if (c.selected.length) { event.preventDefault(); w.patchPane(pane, { selected: [] }) }
        return
      }
      if (event.key === ' ' && c.selected[0] && !(target instanceof HTMLElement && target.closest('button,[role="button"]'))) {
        event.preventDefault()
        w.preview(pane, c.selected[0])
      }
    }

    function onPaste(event: ClipboardEvent) {
      const w = ref.current
      if (event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable="true"],[role="menu"],[role="dialog"]')) return
      if (w.overlay) return
      const pane = w.workspace.activePane
      const c = w.workspace.panes[pane].current
      if (c.module === 'workbench' && c.view === 'canvas') return
      if (c.module === 'trash') return

      const folderId = c.module === 'library' ? c.resourceId : null
      const inbox = true

      if (w.persistentLibrary) {
        const items = [...(event.clipboardData?.items ?? [])]
        const hasBinary = items.some(i => i.kind === 'file')
        const hasText = items.some(i => i.kind === 'string' && i.type === 'text/plain')
        if (hasBinary || !hasText) {
          event.preventDefault()
          void w.importClipboard({ folderId, inbox })
        }
        return
      }

      const imageFiles = [...(event.clipboardData?.files ?? [])].filter(file => file.type.startsWith('image/'))
      if (!imageFiles.length) return
      event.preventDefault()
      for (const file of imageFiles) {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            void w.importImageData({
              dataUrl: reader.result,
              name: file.name.replace(/\.[^.]+$/, '') || '剪贴板图片',
              source: '剪贴板粘贴',
              folderId,
              inbox,
            })
          }
        }
        reader.readAsDataURL(file)
      }
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('paste', onPaste)
    }
  }, [])
}

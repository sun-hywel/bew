/**
 * [INPUT]: React、共享演示命令/会话转移与受限 DesktopAPI。
 * [OUTPUT]: WorkbenchProvider / useWorkbench，统一内容、独立查看目标/选择锚点、批量整理、编辑、工具、导航分组偏好与保存行为。
 * [POS]: renderer 应用状态边界；各组件只发业务动作；health=null 的网页预览仅内存运行，禁止保存。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import type { Health, ModuleId, PaneContext, PaneId, ViewId, Workspace } from '../../../shared/contracts'
import { contentReducer, insertAssets, type HistoryState } from '../../../shared/commands'
import { seedContent, visibleAssets, folders, type BoardItem, type DemoContent } from '../../../shared/demo'
import { changeView, constrainWidth, dropContext, freshContext, navigate, toggleSplit, updateContext } from '../../../shared/workspace'

export type Editor = { pane: PaneId; boardId: string; item: BoardItem; original: string; draft: string; isNew: boolean }
export type Overlay = { kind: 'settings' | 'design' } | { kind: 'preview'; pane: PaneId; ids: string[]; index: number } | { kind: 'search'; pane: PaneId; scope?: PaneContext } | { kind: 'insert'; pane: PaneId; boardId: string }
export type WorkspaceTab = {
  id: string
  split: boolean
  ratio: number
  activePane: PaneId
  panes: Workspace['panes']
  inspected: Record<PaneId, string | null>
}
export type AssetTransfer = {
  sourcePane: PaneId
  assetIds: string[]
  label: string
  thumbnail?: string
  x: number
  y: number
  targetKey: string | null
  targetLabel: string | null
}

export function canAcceptAssetDrop(context: PaneContext): boolean {
  if (context.module === 'inbox') return true
  if (context.module === 'workbench') return context.resourceId !== null
  return context.resourceId !== null || context.query.startsWith('#') || context.purpose !== 'all'
}

function snapshotTab(id: string, workspace: Workspace, inspected: Record<PaneId, string | null>): WorkspaceTab {
  return {
    id,
    split: workspace.split,
    ratio: workspace.ratio,
    activePane: workspace.activePane,
    panes: structuredClone(workspace.panes),
    inspected: { ...inspected },
  }
}

function useController(initial: Workspace, health: Health | null, temporary: boolean) {
  const [workspace, setWorkspace] = useState(initial)
  const [state, dispatch] = useReducer(contentReducer, undefined, () => ({ content: seedContent(), histories: {} } as HistoryState))
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [inspector, setInspector] = useState(false)
  const [inspected, setInspected] = useState<Record<PaneId, string | null>>({ left: null, right: null })
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => [snapshotTab('tab-1', initial, { left: null, right: null })])
  const [activeTabId, setActiveTabId] = useState('tab-1')
  const [assetTransfer, setAssetTransfer] = useState<AssetTransfer | null>(null)
  const [separateSmartFolders, setSeparateSmartFolders] = useState(false)
  const [editor, setEditorState] = useState<Editor | null>(null)
  const [notice, setNotice] = useState('')
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'failed' | 'temporary'>(temporary ? 'temporary' : 'saving')
  const [saveError, setSaveError] = useState('')
  const [width, setWidth] = useState(1000)
  const contentRef = useRef(state.content); contentRef.current = state.content
  const workspaceRef = useRef(workspace); workspaceRef.current = workspace
  const inspectedRef = useRef(inspected); inspectedRef.current = inspected
  const tabsRef = useRef(tabs); tabsRef.current = tabs
  const activeTabIdRef = useRef(activeTabId); activeTabIdRef.current = activeTabId
  const nextTabNumber = useRef(2)
  const widthRef = useRef(width); widthRef.current = width
  const editorRef = useRef(editor); editorRef.current = editor
  const composing = useRef(false)
  const deferred = useRef<(() => void) | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const selectionAnchors = useRef<Partial<Record<PaneId, { scope: string; id: string }>>>({})

  function setEditor(value: Editor | null) { editorRef.current = value; setEditorState(value) }
  function commit(domain: string, content: DemoContent) { contentRef.current = content; dispatch({ type: 'commit', domain, content }) }
  function finishEditor(cancel = false) {
    const edit = editorRef.current
    if (!edit) return
    if (composing.current) { deferred.current = () => finishEditor(cancel); return }
    if (!cancel && (!edit.isNew || edit.draft.trim())) {
      const content = contentRef.current
      const nextItem = { ...edit.item, text: edit.draft, height: Math.max(edit.item.height, edit.draft.split('\n').length * 24 + 32) }
      commit(edit.boardId, { ...content, boards: content.boards.map(b => b.id !== edit.boardId ? b : { ...b, items: edit.isNew ? [...b.items, nextItem] : b.items.map(i => i.id === edit.item.id ? nextItem : i) }) })
      setWorkspace(w => updateContext(w, edit.pane, { selected: [edit.item.id] }))
    } else if (edit.isNew) setWorkspace(w => updateContext(w, edit.pane, { selected: [] }))
    setEditor(null)
  }
  function afterEdit(action: () => void) {
    if (composing.current) { deferred.current = () => afterEdit(action); return }
    finishEditor(); action()
  }
  function navigatePane(pane: PaneId, module: ModuleId, resource?: string | null) {
    afterEdit(() => setWorkspace(w => navigate(w, pane, module, resource)))
  }
  function focusPane(pane: PaneId) {
    if (workspaceRef.current.activePane === pane) return
    afterEdit(() => setWorkspace(w => ({ ...w, activePane: pane })))
  }
  function patchPane(pane: PaneId, patch: Partial<PaneContext>) { setWorkspace(w => updateContext(w, pane, patch)) }
  function filter(pane: PaneId, patch: Pick<Partial<PaneContext>, 'query' | 'purpose'>) {
    const previous = workspaceRef.current.panes[pane].current
    const visible = new Set(visibleAssets(contentRef.current, { ...previous, ...patch }).map(a => a.id))
    const hidden = previous.selected.filter(id => !visible.has(id)).length
    if (hidden && previous.view !== 'canvas') setNotice(`已清除 ${hidden} 个隐藏选择`)
    setWorkspace(w => {
      const current = { ...w.panes[pane].current, ...patch }
      const valid = new Set(visibleAssets(contentRef.current, current).map(a => a.id))
      const selected = current.view === 'canvas' ? current.selected : current.selected.filter(id => valid.has(id))
      return updateContext(w, pane, { ...patch, selected })
    })
  }
  function switchView(pane: PaneId, view: ViewId) {
    afterEdit(() => setWorkspace(w => {
      const c = w.panes[pane].current
      const board = contentRef.current.boards.find(b => b.id === c.resourceId)
      let selected = c.selected
      if (c.view === 'canvas' && view !== 'canvas') selected = [...new Set(board?.items.filter(i => c.selected.includes(i.id) && i.assetId).map(i => i.assetId!) ?? [])]
      else if (c.view !== 'canvas' && view === 'canvas') selected = []
      if (view === 'grid' || view === 'list') { const valid = new Set(visibleAssets(contentRef.current, c).map(a => a.id)); selected = selected.filter(id => valid.has(id)) }
      return changeView(w, pane, view, selected)
    }))
  }
  function split() { afterEdit(() => {
    if (!workspaceRef.current.split && width < 648) setNotice('当前窗口不足以容纳两个窗格，请先加宽窗口')
    setWorkspace(w => toggleSplit(w, width))
  }) }
  function openOverlay(value: Overlay) {
    afterEdit(() => {
      if (value.kind === 'preview') {
        setWorkspace(current => current.activePane === value.pane ? current : { ...current, activePane: value.pane })
        setInspected(current => ({ ...current, [value.pane]: value.ids[value.index] ?? null }))
      }
      if (!overlay) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setOverlay(value.kind === 'search' ? { ...value, scope: structuredClone(workspaceRef.current.panes[value.pane].current) } : value)
    })
  }
  function closeOverlay() {
    setOverlay(null)
    requestAnimationFrame(() => {
      const target = returnFocus.current?.isConnected ? returnFocus.current : document.querySelector<HTMLElement>(`[data-pane="${workspaceRef.current.activePane}"]`)
      target?.focus({ preventScroll: true })
    })
  }
  function preview(pane: PaneId, assetId: string) {
    const ids = visibleAssets(contentRef.current, workspaceRef.current.panes[pane].current).map(a => a.id)
    if (!ids.includes(assetId)) ids.push(assetId)
    openOverlay({ kind: 'preview', pane, ids, index: ids.indexOf(assetId) })
  }
  function inspect(pane: PaneId, assetId: string) {
    if (!contentRef.current.assets.some(asset => asset.id === assetId)) return
    afterEdit(() => {
      setWorkspace(current => current.activePane === pane ? current : { ...current, activePane: pane })
      setInspected(current => ({ ...current, [pane]: assetId }))
      setInspector(true)
    })
  }
  function history(direction: 'undo' | 'redo', domain?: string) {
    const c = workspaceRef.current.panes[workspaceRef.current.activePane].current
    const target = domain ?? (c.module === 'workbench' && c.resourceId && c.view === 'canvas' ? c.resourceId : 'library')
    dispatch({ type: direction, domain: target })
  }
  function select(pane: PaneId, id: string, additive = false, range = false) {
    const context = workspaceRef.current.panes[pane].current
    const scope = `${context.module}:${context.resourceId}:${context.query}:${context.purpose}:${context.view === 'canvas' ? 'canvas' : 'assets'}`
    const anchor = selectionAnchors.current[pane]
    const anchorId = anchor?.scope === scope && context.selected.includes(anchor.id) ? anchor.id : context.selected[0] ?? id
    if (!range || !context.selected.length) selectionAnchors.current[pane] = { scope, id }
    setWorkspace(w => {
      const c = w.panes[pane].current
      let selected = additive ? c.selected.includes(id) ? c.selected.filter(i => i !== id) : [...c.selected, id] : [id]
      if (range && c.selected.length) {
        const ids = visibleAssets(contentRef.current, c).map(a => a.id)
        const start = ids.indexOf(anchorId), end = ids.indexOf(id)
        if (start >= 0 && end >= 0) {
          const interval = ids.slice(Math.min(start, end), Math.max(start, end) + 1)
          selected = interval
        }
      }
      return updateContext({ ...w, activePane: pane }, pane, { selected })
    })
  }
  function organizeSelected(pane: PaneId, change: { tag: string } | { folderId: string }) {
    const c = workspaceRef.current.panes[pane].current
    if (c.view === 'canvas' || c.view === 'boards') return
    const content = contentRef.current
    const ids = new Set(visibleAssets(content, c).filter(asset => c.selected.includes(asset.id)).map(asset => asset.id))
    if (!ids.size || ('folderId' in change && !folders.some(folder => folder.id === change.folderId))) return
    if ('tag' in change && !change.tag.trim()) return
    const assets = content.assets.map(asset => !ids.has(asset.id) ? asset : 'tag' in change
      ? { ...asset, tags: [...new Set([...asset.tags, change.tag.trim().normalize('NFC')])] }
      : { ...asset, folders: [change.folderId] })
    commit('library', { ...content, assets })
    setNotice(`已${'tag' in change ? '添加标签' : '移到文件夹'} · ${ids.size} 项`)
  }
  function addToBoard(pane: PaneId, boardId: string, ids: string[], at?: { x: number; y: number }) {
    const content = contentRef.current
    const next = insertAssets(content, boardId, ids, at?.x, at?.y)
    if (next === content) { setNotice('目标或素材已不可用，未创建引用'); return }
    commit(boardId, next)
    const newIds = next.boards.find(b => b.id === boardId)!.items.slice(-ids.length).map(i => i.id)
    setWorkspace(w => w.panes[pane].current.resourceId === boardId ? ({ ...updateContext(w, pane, { selected: newIds }), activePane: pane }) : w)
    setNotice(`已加入 ${ids.length} 个演示引用；原素材仍在库中`)
  }
  function dropAssetsToContext(ids: string[], target: PaneContext, options?: { pane?: PaneId; at?: { x: number; y: number } }) {
    const content = contentRef.current
    const validIds = [...new Set(ids)].filter(id => content.assets.some(asset => asset.id === id))
    if (!validIds.length) return
    const idSet = new Set(validIds)
    if (target.module === 'workbench') {
      if (!target.resourceId) return
      addToBoard(options?.pane ?? workspaceRef.current.activePane, target.resourceId, validIds, options?.at)
      return
    }
    if (target.module === 'inbox') {
      const assets = content.assets.map(asset => idSet.has(asset.id) ? { ...asset, inbox: true } : asset)
      commit('library', { ...content, assets })
      setNotice(`已加入「待整理」 · ${validIds.length} 项`)
      return
    }
    if (target.resourceId) {
      const folder = folders.find(f => f.id === target.resourceId)
      if (!folder) return
      const assets = content.assets.map(asset => idSet.has(asset.id) ? { ...asset, folders: [...new Set([...asset.folders, folder.id])] } : asset)
      commit('library', { ...content, assets })
      setNotice(`已添加到「${folder.name}」 · ${validIds.length} 项`)
      return
    }
    if (target.query.startsWith('#')) {
      const tag = target.query.slice(1).trim().normalize('NFC')
      if (!tag) return
      const assets = content.assets.map(asset => idSet.has(asset.id) ? { ...asset, tags: [...new Set([...asset.tags, tag])] } : asset)
      commit('library', { ...content, assets })
      setNotice(`已添加标签「${tag}」 · ${validIds.length} 项`)
      return
    }
    if (target.purpose !== 'all') {
      const purpose = target.purpose
      const labels = { reference: '参考素材', usable: '可用素材', unclassified: '未分类用途' } as const
      const assets = content.assets.map(asset => {
        if (!idSet.has(asset.id)) return asset
        const purposes = purpose === 'unclassified' ? [] : [...new Set([...asset.purposes, purpose])]
        return { ...asset, purposes }
      })
      commit('library', { ...content, assets })
      setNotice(`已添加到「${labels[purpose]}」 · ${validIds.length} 项`)
    }
  }
  function removeSelected(pane: PaneId) {
    const c = workspaceRef.current.panes[pane].current
    if (c.view !== 'canvas' || c.module !== 'workbench' || !c.resourceId) return
    const content = contentRef.current
    commit(c.resourceId, { ...content, boards: content.boards.map(b => b.id !== c.resourceId ? b : { ...b, items: b.items.filter(i => !c.selected.includes(i.id)) }) })
    patchPane(pane, { selected: [] })
  }
  function startEditor(pane: PaneId, item: BoardItem) {
    const c = workspaceRef.current.panes[pane].current
    if (!c.resourceId || item.type === 'image') return
    if (editorRef.current && editorRef.current.pane !== pane && editorRef.current.item.id === item.id) { setNotice('这个对象正在另一栏编辑'); return }
    afterEdit(() => { setEditor({ pane, boardId: c.resourceId!, item, original: item.text ?? '', draft: item.text ?? '', isNew: false }); patchPane(pane, { selected: [item.id] }) })
  }
  function createNote(pane: PaneId, type: 'note' | 'text', at?: { x: number; y: number }) {
    const c = workspaceRef.current.panes[pane].current
    if (c.module !== 'workbench' || c.view !== 'canvas' || !c.resourceId) return
    afterEdit(() => {
      const item: BoardItem = { id: `demo-item-${crypto.randomUUID()}`, type, text: '', x: at?.x ?? (80 - c.camera.x) / c.camera.zoom, y: at?.y ?? (100 - c.camera.y) / c.camera.zoom, width: 250, height: type === 'note' ? 150 : 52 }
      setEditor({ pane, boardId: c.resourceId!, item, original: '', draft: '', isNew: true }); patchPane(pane, { selected: [item.id] })
    })
  }
  function completeInbox(pane: PaneId) {
    const c = workspaceRef.current.panes[pane].current
    const visible = new Set(visibleAssets(contentRef.current, c).map(a => a.id))
    const ids = c.selected.filter(id => visible.has(id))
    if (!ids.length) return
    const content = contentRef.current
    commit('library', { ...content, assets: content.assets.map(a => ids.includes(a.id) ? { ...a, inbox: false } : a) })
    if (c.module === 'inbox') patchPane(pane, { selected: [] })
    setNotice(`演示：${ids.length} 项已移出待整理，库记录仍保留`)
  }
  function newBoard() {
    const id = `demo-board-${crypto.randomUUID()}`
    afterEdit(() => {
      dispatch({ type: 'add-board', board: { id, name: `未命名画板 ${contentRef.current.boards.length + 1}`, description: '演示画板，仅本次运行。', items: [] } })
      setWorkspace(w => navigate(w, w.activePane, 'workbench', id))
      setNotice('已新建演示画板；关闭应用后不保留内容')
    })
  }

  useEffect(() => { document.documentElement.dataset.theme = workspace.theme }, [workspace.theme])
  useEffect(() => {
    if (temporary || !health) return
    let current = true
    setSaveState('saving')
    void window.desktop!.saveWorkspace(workspace).then(result => {
      if (!current) return
      setSaveState(result.ok ? 'saved' : 'failed')
      setSaveError(result.ok ? '' : result.error.message)
    }).catch(() => { if (current) { setSaveState('failed'); setSaveError('桌面连接中断，工作空间未保存') } })
    return () => { current = false }
  }, [workspace, temporary, health])

  useEffect(() => {
    setWorkspace(w => {
      let next = w
      for (const id of ['left', 'right'] as const) {
        const c = w.panes[id].current
        const valid = new Set(c.view === 'canvas' ? state.content.boards.find(b => b.id === c.resourceId)?.items.map(i => i.id) : visibleAssets(state.content, c).map(a => a.id))
        const selected = c.selected.filter(key => valid.has(key) || editorRef.current?.item.id === key)
        if (selected.length !== c.selected.length) next = updateContext(next, id, { selected })
      }
      return next
    })
  }, [state.content])

  useEffect(() => {
    setInspected(current => {
      const next = { ...current }
      for (const pane of ['left', 'right'] as const) {
        if (current[pane] && !visibleAssets(state.content, workspace.panes[pane].current).some(asset => asset.id === current[pane])) next[pane] = null
      }
      return next.left === current.left && next.right === current.right ? current : next
    })
  }, [workspace.panes, state.content])

  function applyTab(tab: WorkspaceTab) {
    setActiveTabId(tab.id)
    setInspected({ ...tab.inspected })
    setWorkspace(current => constrainWidth({
      ...current,
      split: tab.split,
      ratio: tab.ratio,
      activePane: tab.activePane,
      panes: structuredClone(tab.panes),
    }, widthRef.current))
  }
  function switchTab(id: string) {
    if (id === activeTabIdRef.current) return
    const target = tabsRef.current.find(tab => tab.id === id)
    if (!target) return
    afterEdit(() => {
      const currentId = activeTabIdRef.current
      const snapshot = snapshotTab(currentId, workspaceRef.current, inspectedRef.current)
      setTabs(list => list.map(tab => tab.id === currentId ? snapshot : tab))
      applyTab(target)
    })
  }
  function openTab(context?: PaneContext) {
    afterEdit(() => {
      const currentId = activeTabIdRef.current
      const snapshot = snapshotTab(currentId, workspaceRef.current, inspectedRef.current)
      const id = `tab-${nextTabNumber.current++}`
      const primary = context ? structuredClone(context) : freshContext('workbench')
      const created: WorkspaceTab = {
        id,
        split: false,
        ratio: 0.5,
        activePane: 'left',
        panes: {
          left: { current: primary, recent: {} },
          right: { current: freshContext('library'), recent: {} },
        },
        inspected: { left: null, right: null },
      }
      setTabs(list => [...list.map(tab => tab.id === currentId ? snapshot : tab), created])
      applyTab(created)
    })
  }
  function closeTab(id: string) {
    const list = tabsRef.current
    if (list.length <= 1) return
    const index = list.findIndex(tab => tab.id === id)
    if (index < 0) return
    if (id !== activeTabIdRef.current) {
      setTabs(current => current.filter(tab => tab.id !== id))
      return
    }
    afterEdit(() => {
      const next = list[index - 1] ?? list[index + 1]
      if (!next) return
      setTabs(current => current.filter(tab => tab.id !== id))
      applyTab(next)
    })
  }

  const liveTabs = tabs.map(tab => tab.id === activeTabId
    ? { ...tab, split: workspace.split, ratio: workspace.ratio, activePane: workspace.activePane, panes: workspace.panes, inspected }
    : tab)

  return { workspace, setWorkspace, health, content: state.content, contentRef, histories: state.histories, editor, overlay, inspector, inspected, notice, saveState, saveError, width,
    tabs: liveTabs, activeTabId, switchTab, openTab, closeTab, assetTransfer, setAssetTransfer, dropAssetsToContext,
    setNotice, setInspector, separateSmartFolders, setSeparateSmartFolders, navigatePane, focusPane, patchPane, filter, switchView, split, openOverlay, closeOverlay, preview, inspect, history, select, addToBoard, removeSelected,
    startEditor, createNote, finishEditor, completeInbox, organizeSelected, commit, afterEdit, newBoard,
    editDraft: (draft: string) => { if (editorRef.current) setEditor({ ...editorRef.current, draft }) },
    composition: (active: boolean) => { composing.current = active; if (!active) { const action = deferred.current; deferred.current = null; if (action) queueMicrotask(action) } },
    resizeWorkspace: (value: number) => { setWidth(value); setWorkspace(w => constrainWidth(w, value)) },
    dropNavigation: (side: PaneId, context: PaneContext) => {
      const valid = !context.resourceId || (context.module === 'library' ? folders.some(f => f.id === context.resourceId) : contentRef.current.boards.some(b => b.id === context.resourceId))
      if (!valid) { setNotice('目标资源已不可用，布局保持不变'); return }
      afterEdit(() => setWorkspace(w => dropContext(w, side, context)))
    },
  }
}

export type Workbench = ReturnType<typeof useController>
const Context = createContext<Workbench | null>(null)
export function WorkbenchProvider({ initial, health, temporary, children }: { initial: Workspace; health: Health | null; temporary: boolean; children: ReactNode }) {
  return <Context.Provider value={useController(initial, health, temporary)}>{children}</Context.Provider>
}
export function useWorkbench(): Workbench { const value = useContext(Context); if (!value) throw new Error('缺少工作区 Provider'); return value }

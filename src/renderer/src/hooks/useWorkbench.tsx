/**
 * [INPUT]: 依赖 React、shared/commands、shared/demo、shared/workspace、useWorkspaceTabs 与 useLibraryActions。
 * [OUTPUT]: 提供 WorkbenchProvider、useWorkbench 及 Editor/Overlay/WorkspaceTab/AssetTransfer 类型。
 * [POS]: renderer 应用状态总边界；各组件只发业务动作；health=null 的网页预览仅内存运行，禁止写入桌面设置。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { defaultAssetFilters, type Health, type ImportJobProgress, type LibraryAsset, type LibrarySnapshot, type ModuleId, type PaneContext, type PaneId, type ViewId, type Workspace } from '../../../shared/contracts'
import { contentReducer, insertAssets, type HistoryState } from '../../../shared/commands'
import { fromLibraryBoards, seedContent, visibleAssets, type BoardItem, type DemoContent } from '../../../shared/demo'
import { changeView, constrainWidth, dropContext, MIN_SPLIT_WIDTH, navigate, toggleSplit, updateContext } from '../../../shared/workspace'
import { createImageSceneElements, seedItemsToSceneElements } from '../lib/excalidraw-scene'
import { useLibraryActions } from './useLibraryActions'
import { useWorkspaceTabs, type WorkspaceTab } from './useWorkspaceTabs'

export type { WorkspaceTab }
export { canAcceptAssetDrop } from '../lib/drag'

export type Editor = { pane: PaneId; boardId: string; item: BoardItem; original: string; draft: string; isNew: boolean }
export type Overlay =
  | { kind: 'settings' | 'design' }
  | { kind: 'preview'; pane: PaneId; ids: string[]; index: number }
  | { kind: 'search'; pane: PaneId; scope?: PaneContext }
  | { kind: 'insert'; pane: PaneId; boardId: string }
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

function useController(initial: Workspace, health: Health | null, initialLibrary: LibrarySnapshot | null, temporary: boolean) {
  const persistentLibrary = Boolean(health && !temporary && initialLibrary && window.desktop)
  const [libraryPath, setLibraryPath] = useState<string | null>(initialLibrary?.libraryPath ?? null)
  const [workspace, setWorkspace] = useState(initial)
  const [state, dispatch] = useReducer(contentReducer, undefined, () => ({
    content: initialLibrary
      ? { assets: initialLibrary.assets, folders: initialLibrary.folders, boards: fromLibraryBoards(initialLibrary.boards) }
      : seedContent(),
    histories: {},
  } as HistoryState))
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [inspector, setInspector] = useState(false)
  const [inspected, setInspected] = useState<Record<PaneId, string | null>>({ left: null, right: null })
  const [assetTransfer, setAssetTransfer] = useState<AssetTransfer | null>(null)
  const [separateSmartFolders, setSeparateSmartFolders] = useState(false)
  const [filterBarOpen, setFilterBarOpen] = useState<Record<PaneId, boolean>>({ left: false, right: false })
  const [jobs, setJobs] = useState<ImportJobProgress[]>([])
  const [editor, setEditorState] = useState<Editor | null>(null)
  const [notice, setNotice] = useState('')
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'failed' | 'temporary'>(temporary ? 'temporary' : 'saving')
  const [saveError, setSaveError] = useState('')
  const [width, setWidth] = useState(1000)

  const contentRef = useRef(state.content); contentRef.current = state.content
  const workspaceRef = useRef(workspace); workspaceRef.current = workspace
  const inspectedRef = useRef(inspected); inspectedRef.current = inspected
  const widthRef = useRef(width); widthRef.current = width
  const editorRef = useRef(editor); editorRef.current = editor
  const composing = useRef(false)
  const deferred = useRef<(() => void) | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const selectionAnchors = useRef<Partial<Record<PaneId, { scope: string; id: string }>>>({})

  /* ========================================================================== *
   *  画板编辑与 IME 边界
   * ========================================================================== */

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

  /* ========================================================================== *
   *  窗格导航、筛选、选择与浮层
   * ========================================================================== */

  function navigatePane(pane: PaneId, module: ModuleId, resource?: string | null) {
    afterEdit(() => setWorkspace(w => navigate(w, pane, module, resource)))
  }

  function focusPane(pane: PaneId) {
    if (workspaceRef.current.activePane === pane) return
    afterEdit(() => setWorkspace(w => ({ ...w, activePane: pane })))
  }

  function patchPane(pane: PaneId, patch: Partial<PaneContext>) { setWorkspace(w => updateContext(w, pane, patch)) }

  function filter(pane: PaneId, patch: Pick<Partial<PaneContext>, 'query' | 'purpose' | 'filters'>) {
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

  function toggleFilterBar(pane: PaneId) {
    setFilterBarOpen(prev => ({ ...prev, [pane]: !prev[pane] }))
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

  function split() {
    afterEdit(() => {
      if (!workspaceRef.current.split && width < MIN_SPLIT_WIDTH) setNotice('当前窗口不足以容纳两个窗格，请先加宽窗口')
      setWorkspace(w => toggleSplit(w, width))
    })
  }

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
    const scope = `${context.module}:${context.resourceId}:${context.query}:${context.purpose}:${JSON.stringify(context.filters ?? defaultAssetFilters)}:${context.view === 'canvas' ? 'canvas' : 'assets'}`
    const anchor = selectionAnchors.current[pane]
    const anchorId = anchor?.scope === scope && context.selected.includes(anchor.id) ? anchor.id : context.selected[0] ?? id
    if (!range || !context.selected.length) selectionAnchors.current[pane] = { scope, id }
    setWorkspace(w => {
      const c = w.panes[pane].current
      let selected = additive ? c.selected.includes(id) ? c.selected.filter(i => i !== id) : [...c.selected, id] : [id]
      if (range && c.selected.length) {
        const ids = visibleAssets(contentRef.current, c).map(a => a.id)
        const start = ids.indexOf(anchorId), end = ids.indexOf(id)
        if (start >= 0 && end >= 0) selected = ids.slice(Math.min(start, end), Math.max(start, end) + 1)
      }
      return updateContext({ ...w, activePane: pane }, pane, { selected })
    })
  }

  /* ========================================================================== *
   *  演示画板操作
   * ========================================================================== */

  function addToBoard(pane: PaneId, boardId: string, ids: string[], at?: { x: number; y: number }) {
    const content = contentRef.current
    const board = content.boards.find(b => b.id === boardId)
    const assetsToAdd = ids.map(id => content.assets.find(a => a.id === id)).filter((a): a is NonNullable<typeof a> => Boolean(a))
    if (!board || !assetsToAdd.length) { setNotice('目标或素材已不可用，未创建引用'); return }
    const existingElements = board.elements ?? seedItemsToSceneElements(board.items)
    const added = createImageSceneElements(assetsToAdd, at?.x ?? 60, at?.y ?? 60)
    const nextElements = [...existingElements, ...added]
    void libraryActions.saveBoardScene(boardId, nextElements)
    const newIds = added.map(el => String(el.id))
    setWorkspace(w => w.panes[pane].current.resourceId === boardId ? ({ ...updateContext(w, pane, { selected: newIds }), activePane: pane }) : w)
    setNotice(`已加入 ${assetsToAdd.length} 个图片引用；原素材仍在库中`)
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

  function newBoard() {
    afterEdit(() => { void libraryActions.createBoard() })
  }

  /* ========================================================================== *
   *  子 Hook 组合与副作用同步
   * ========================================================================== */

  const libraryActions = useLibraryActions({
    persistentLibrary, contentRef, workspaceRef, dispatch, setWorkspace,
    setLibraryPath, setNotice, patchPane, commit, addToBoard,
  })
  const tabActions = useWorkspaceTabs({
    initial, workspace, workspaceRef, setWorkspace,
    inspected, inspectedRef, setInspected, widthRef, afterEdit,
  })

  const libraryStats = useMemo(() => {
    let activeCount = 0
    let inboxCount = 0
    let trashedCount = 0
    const folderCounts = new Map<string, number>()
    const purposeCounts = { reference: 0, usable: 0, unclassified: 0 }
    const tagCountMap = new Map<string, number>()
    const formatSet = new Set<string>()
    const assetById = new Map<string, LibraryAsset>()

    for (const asset of state.content.assets) {
      assetById.set(asset.id, asset)
      if (asset.trashedAt !== null) {
        trashedCount++
        continue
      }
      activeCount++
      if (asset.inbox) inboxCount++
      if (asset.format) formatSet.add(asset.format.toUpperCase())
      if (asset.purposes.length === 0) {
        purposeCounts.unclassified++
      } else {
        for (const purpose of asset.purposes) {
          purposeCounts[purpose]++
        }
      }
      for (const folderId of asset.folders) {
        folderCounts.set(folderId, (folderCounts.get(folderId) ?? 0) + 1)
      }
      for (const tag of asset.tags) {
        tagCountMap.set(tag, (tagCountMap.get(tag) ?? 0) + 1)
      }
    }

    const tagCounts = [...tagCountMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
    const availableFormats = [...formatSet].sort()

    return {
      activeCount,
      inboxCount,
      trashedCount,
      folderCounts,
      purposeCounts,
      tagCounts,
      availableFormats,
      assetById,
    }
  }, [state.content.assets])

  useEffect(() => {
    if (!window.desktop?.onJobProgress) return
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const unsubscribe = window.desktop.onJobProgress(progress => {
      setJobs(prev => {
        const index = prev.findIndex(item => item.jobId === progress.jobId)
        if (index < 0) return [...prev, progress]
        const next = [...prev]
        next[index] = progress
        return next
      })
      const existingTimer = timers.get(progress.jobId)
      if (existingTimer) {
        clearTimeout(existingTimer)
        timers.delete(progress.jobId)
      }
      if (progress.phase === 'completed' || progress.phase === 'cancelled' || progress.phase === 'failed') {
        const timer = setTimeout(() => {
          timers.delete(progress.jobId)
          setJobs(prev => prev.filter(item => item.jobId !== progress.jobId))
        }, 3500)
        timers.set(progress.jobId, timer)
      }
    })
    return () => {
      unsubscribe()
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  async function cancelJob(jobId: string) {
    if (!window.desktop?.cancelJob) return
    await window.desktop.cancelJob(jobId)
  }

  function dismissJob(jobId: string) {
    setJobs(prev => prev.filter(item => item.jobId !== jobId))
  }

  useEffect(() => {
    document.documentElement.dataset.theme = workspace.theme
    document.documentElement.dataset.mode = workspace.theme
  }, [workspace.theme])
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
        if (!c.selected.length) continue
        const valid = new Set(c.view === 'canvas' ? state.content.boards.find(b => b.id === c.resourceId)?.items.map(i => i.id) : visibleAssets(state.content, c).map(a => a.id))
        const selected = c.selected.filter(key => valid.has(key) || editorRef.current?.item.id === key)
        if (selected.length !== c.selected.length) next = updateContext(next, id, { selected })
      }
      return next
    })
  }, [state.content])

  useEffect(() => {
    if (!inspectedRef.current.left && !inspectedRef.current.right) return
    setInspected(current => {
      const next = { ...current }
      for (const pane of ['left', 'right'] as const) {
        if (current[pane] && !visibleAssets(state.content, workspace.panes[pane].current).some(asset => asset.id === current[pane])) next[pane] = null
      }
      return next.left === current.left && next.right === current.right ? current : next
    })
  }, [workspace.panes, state.content])

  return {
    workspace, setWorkspace, health, persistentLibrary, libraryPath, content: state.content, contentRef, histories: state.histories,
    libraryStats, jobs, cancelJob, dismissJob, filterBarOpen, toggleFilterBar,
    editor, overlay, inspector, inspected, notice, saveState, saveError, width,
    assetTransfer, setAssetTransfer,
    ...tabActions,
    ...libraryActions,
    setNotice, setInspector, separateSmartFolders, setSeparateSmartFolders,
    navigatePane, focusPane, patchPane, filter, switchView, split, openOverlay, closeOverlay,
    preview, inspect, history, select, addToBoard, removeSelected,
    startEditor, createNote, finishEditor, commit, afterEdit, newBoard,
    editDraft: (draft: string) => { if (editorRef.current) setEditor({ ...editorRef.current, draft }) },
    composition: (active: boolean) => { composing.current = active; if (!active) { const action = deferred.current; deferred.current = null; if (action) queueMicrotask(action) } },
    resizeWorkspace: (value: number) => { setWidth(value); setWorkspace(w => constrainWidth(w, value)) },
    dropNavigation: (side: PaneId, context: PaneContext) => {
      const valid = !context.resourceId || (context.module === 'library' ? contentRef.current.folders.some(f => f.id === context.resourceId) : contentRef.current.boards.some(b => b.id === context.resourceId))
      if (!valid) { setNotice('目标资源已不可用，布局保持不变'); return }
      afterEdit(() => setWorkspace(w => dropContext(w, side, context)))
    },
  }
}

export type Workbench = ReturnType<typeof useController>
const Context = createContext<Workbench | null>(null)
export function WorkbenchProvider({ initial, health, initialLibrary = null, temporary, children }: { initial: Workspace; health: Health | null; initialLibrary?: LibrarySnapshot | null; temporary: boolean; children: ReactNode }) {
  return <Context.Provider value={useController(initial, health, initialLibrary, temporary)}>{children}</Context.Provider>
}
export function useWorkbench(): Workbench { const value = useContext(Context); if (!value) throw new Error('缺少工作区 Provider'); return value }

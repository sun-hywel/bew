/**
 * [INPUT]: 依赖 React state/ref 与 shared/workspace 的 freshContext、constrainWidth。
 * [OUTPUT]: 提供 WorkspaceTab 类型与 useWorkspaceTabs Hook（标签快照、切换、新建与关闭）。
 * [POS]: useWorkbench 的子状态模块；仅管理多标签工作区布局快照，不修改底层持久化契约。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import type { PaneContext, PaneId, Workspace } from '../../../shared/contracts'
import { constrainWidth, freshContext } from '../../../shared/workspace'

export type WorkspaceTab = {
  id: string
  split: boolean
  ratio: number
  activePane: PaneId
  panes: Workspace['panes']
  inspected: Record<PaneId, string | null>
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

type UseWorkspaceTabsDeps = {
  initial: Workspace
  workspace: Workspace
  workspaceRef: MutableRefObject<Workspace>
  setWorkspace: Dispatch<SetStateAction<Workspace>>
  inspected: Record<PaneId, string | null>
  inspectedRef: MutableRefObject<Record<PaneId, string | null>>
  setInspected: Dispatch<SetStateAction<Record<PaneId, string | null>>>
  widthRef: MutableRefObject<number>
  afterEdit: (action: () => void) => void
}

export function useWorkspaceTabs(deps: UseWorkspaceTabsDeps) {
  const { initial, workspace, workspaceRef, setWorkspace, inspected, inspectedRef, setInspected, widthRef, afterEdit } = deps
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => [snapshotTab('tab-1', initial, { left: null, right: null })])
  const [activeTabId, setActiveTabId] = useState('tab-1')
  const tabsRef = useRef(tabs); tabsRef.current = tabs
  const activeTabIdRef = useRef(activeTabId); activeTabIdRef.current = activeTabId
  const nextTabNumber = useRef(2)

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

  return { tabs: liveTabs, activeTabId, switchTab, openTab, closeTab }
}

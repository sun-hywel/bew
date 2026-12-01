/**
 * [INPUT]: 固定 DesktopAPI、独立网页预览开关、工作空间 schema、Provider 与 Workspace。
 * [OUTPUT]: App 的真实 IPC 启动、失败、重试与明确标记的临时网页预览。
 * [POS]: renderer 启动边界；网页预览无桌面能力；正式入口缺 preload 仍拒绝伪装连接成功。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useState } from 'react'
import { CircleAlert, Layers2, LoaderCircle } from 'lucide-react'
import type { Health, LibrarySnapshot, PaneContext, Workspace } from '../../shared/contracts'
import { workspaceSchema } from '../../shared/contracts'
import { initialWorkspace, freshContext } from '../../shared/workspace'
import { seedBoards, visibleAssets, type DemoContent } from '../../shared/demo'
import { WorkbenchProvider } from './hooks/useWorkbench'
import { Workspace as WorkspaceView } from './components/Workspace'
import { TooltipProvider } from './components/ui/tooltip'
import { Button } from './components/ui/button'

type Boot =
  | { status: 'loading' }
  | { status: 'failed'; message: string; health?: Health }
  | { status: 'ready'; workspace: Workspace; health: Health | null; library: LibrarySnapshot | null; temporary: boolean; warning?: string }
export function App() {
  const [boot, setBoot] = useState<Boot>({ status: 'loading' }), [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    async function load() {
      if (import.meta.env.DEV && import.meta.env.VITE_BROWSER_PREVIEW === 'true' && !window.desktop) {
        setBoot({ status: 'ready', workspace: initialWorkspace(), health: null, library: null, temporary: true }); return
      }
      if (!window.desktop) { setBoot({ status: 'failed', message: '请在桌面应用中打开。当前页面未连接桌面能力。' }); return }
      try {
        const [health, workspace, library] = await Promise.all([window.desktop.health(), window.desktop.readWorkspace(), window.desktop.readLibrary()])
        if (!active) return
        if (!health.ok) { setBoot({ status: 'failed', message: health.error.message }); return }
        if (!library.ok) { setBoot({ status: 'failed', message: library.error.message, health: health.value }); return }
        if (!workspace.ok) { setBoot({ status: 'failed', message: workspace.error.message, health: health.value }); return }
        const value = workspaceSchema.parse(workspace.value ?? initialWorkspace())
        const content: DemoContent = { assets: library.value.assets, folders: library.value.folders, boards: seedBoards() }
        const validBoards = new Set(content.boards.map(b => b.id)), validFolders = new Set(content.folders.map(f => f.id))
        let recovered = false
        function restore(context: PaneContext): PaneContext {
          if (context.resourceId && (context.module === 'workbench' && !validBoards.has(context.resourceId) || context.module === 'library' && !validFolders.has(context.resourceId))) { recovered = true; return freshContext(context.module) }
          const valid = new Set(context.view === 'canvas' ? content.boards.find(b => b.id === context.resourceId)?.items.map(i => i.id) : visibleAssets(content, context).map(a => a.id))
          return { ...context, selected: context.selected.filter(key => valid.has(key)) }
        }
        for (const id of ['left', 'right'] as const) {
          value.panes[id].current = restore(value.panes[id].current)
          value.panes[id].recent = Object.fromEntries(Object.entries(value.panes[id].recent).filter(([, c]) => !c.resourceId || (c.module === 'library' ? validFolders.has(c.resourceId) : validBoards.has(c.resourceId))).map(([key, c]) => [key, restore(c)]))
        }
        setBoot({ status: 'ready', workspace: value, health: health.value, library: library.value, temporary: false, warning: recovered ? '上次的临时演示画板或已删文件夹不可用，已返回对应列表；其他上下文保留。' : undefined })
      } catch { if (active) setBoot({ status: 'failed', message: '桌面连接或工作空间读取失败。未覆盖已有设置。' }) }
    }
    void load()
    return () => { active = false }
  }, [attempt])
  return <TooltipProvider delay={350}>{boot.status === 'ready' ? <WorkbenchProvider initial={boot.workspace} health={boot.health} initialLibrary={boot.library} temporary={boot.temporary}><WorkspaceView />{boot.warning && <div className="recovery-note" role="status">{boot.warning}<Button variant="ghost" size="sm" onClick={() => setBoot({ ...boot, warning: undefined })}>知道了</Button></div>}</WorkbenchProvider> : <div className="boot-screen"><Layers2 size={30} strokeWidth={1.3} />{boot.status === 'loading' ? <><h1>素材工作台</h1><p><LoaderCircle className="spin" size={14} />正在读取工作空间…</p></> : <><CircleAlert size={22} /><h1>暂时无法打开工作空间</h1><p role="alert">{boot.message}</p><div><Button onClick={() => { setBoot({ status: 'loading' }); setAttempt(a => a + 1) }}>重试读取</Button>{boot.health && <Button variant="outline" onClick={() => setBoot({ status: 'ready', workspace: initialWorkspace(), health: boot.health!, library: null, temporary: true })}>临时浏览，不写入设置</Button>}</div></>}</div>}</TooltipProvider>
}

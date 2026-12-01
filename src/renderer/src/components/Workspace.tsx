/**
 * [INPUT]: 依赖 useWorkbench、useShortcuts、useSplitDrop、shared/workspace 布局常量与导航/窗格/属性/浮层组件。
 * [OUTPUT]: 提供 Workspace 桌面主壳：标题栏、标签栏、双栏分隔线、全局属性栏与拖拽反馈。
 * [POS]: renderer 的空间装配层；分隔线与边缘拖放只改变工作空间会话。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, CircleAlert, LoaderCircle, Moon, PanelLeft, PanelLeftClose, Sun, X } from 'lucide-react'
import type { PaneId } from '../../../shared/contracts'
import { MIN_PANE_WIDTH, SPLITTER_WIDTH } from '../../../shared/workspace'
import { useWorkbench } from '../hooks/useWorkbench'
import { useShortcuts } from '../hooks/useShortcuts'
import { IconButton } from './controls'
import { Sidebar } from './Sidebar'
import { SplitDropPreview } from './SplitDropPreview'
import { useSplitDrop } from '../hooks/useSplitDrop'
import { Pane } from './Pane'
import { Inspector } from './Inspector'
import { Overlays } from './Overlays'
import { TabBar } from './TabBar'
import { Button } from './ui/button'

export function Workspace() {
  const w = useWorkbench()
  useShortcuts(w)
  const region = useRef<HTMLDivElement>(null)
  const splitDrop = useSplitDrop(region, w)
  const previewSide = splitDrop.preview.inside && !splitDrop.blocked ? splitDrop.preview.side : null
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [previewRatio, setPreviewRatio] = useState<number | null>(null)
  const resizeRef = useRef(w.resizeWorkspace); resizeRef.current = w.resizeWorkspace
  useEffect(() => {
    const node = region.current!
    const observer = new ResizeObserver(entries => resizeRef.current(entries[0]!.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function startResize(event: React.PointerEvent) {
    const node = region.current!
    const initial = w.workspace.ratio, rect = node.getBoundingClientRect()
    const minimum = Math.max(.25, MIN_PANE_WIDTH / (rect.width - SPLITTER_WIDTH))
    const clamp = (value: number) => Math.max(minimum, Math.min(1 - minimum, value))
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId)
    const move = (e: PointerEvent) => setPreviewRatio(clamp((e.clientX - rect.left) / (rect.width - SPLITTER_WIDTH)))
    const stop = (e: PointerEvent) => { w.setWorkspace(v => ({ ...v, ratio: clamp((e.clientX - rect.left) / (rect.width - SPLITTER_WIDTH)) })); cleanup() }
    const cancel = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setPreviewRatio(initial); cleanup() } }
    const cleanup = () => { setPreviewRatio(null); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('keydown', cancel, true) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop, { once: true }); window.addEventListener('keydown', cancel, true)
  }
  const saveLabels = { saving: '正在保存工作空间', saved: '工作空间已保存', failed: '工作空间保存失败', temporary: w.health ? '临时工作空间' : '网页预览 · 刷新后重置' }
  const SaveIcon = w.saveState === 'saving' ? LoaderCircle : w.saveState === 'saved' ? Check : CircleAlert
  const panes: PaneId[] = w.workspace.split ? ['left', 'right'] : [w.workspace.activePane]
  return <div className={`app-shell ${w.health ? 'is-desktop' : 'is-browser'} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    <header className="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-actions">
          <span className={`save-indicator ${w.saveState === 'failed' ? 'has-error' : ''}`} role="status" title={w.saveError || (w.health ? '只保存布局和浏览上下文，不保存演示素材编辑' : '网页仅预览演示内容，不连接桌面、不写入设置')}><SaveIcon size={12} className={w.saveState === 'saving' ? 'spin' : ''} /><span className="save-indicator-label">{saveLabels[w.saveState]}</span></span>
          <IconButton label={sidebarCollapsed ? '展开侧边导航' : '收起侧边导航'} icon={sidebarCollapsed ? PanelLeft : PanelLeftClose} aria-expanded={!sidebarCollapsed} aria-controls="workbench-sidebar" onClick={() => setSidebarCollapsed(value => !value)} />
          <IconButton label={w.workspace.theme === 'light' ? '切换深色' : '切换浅色'} icon={w.workspace.theme === 'light' ? Moon : Sun} onClick={() => w.setWorkspace(v => ({ ...v, theme: v.theme === 'light' ? 'dark' : 'light' }))} />
        </div>
      </div>
      <TabBar />
    </header>
    <div className="app-body">{!sidebarCollapsed && <Sidebar />}<div className="workspace-frame"><main ref={region} className={`workspace ${w.workspace.split ? 'is-split' : ''} ${previewSide ? `has-split-preview preview-to-${previewSide}` : ''}`} aria-label="内容工作空间" style={w.workspace.split ? { gridTemplateColumns: `minmax(0, ${(previewRatio ?? w.workspace.ratio)}fr) 8px minmax(0, ${1 - (previewRatio ?? w.workspace.ratio)}fr)` } : undefined} onDragOver={splitDrop.over} onDragLeave={splitDrop.leave} onDrop={event => splitDrop.drop(event, previewSide)}>
      {panes.map((id, index) => <Pane key={id} id={id} separator={index === 0 && w.workspace.split ? <div className="splitter" role="separator" aria-label="调整窗格宽度" aria-orientation="vertical" aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(w.workspace.ratio * 100)} tabIndex={0} onPointerDown={startResize} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const min = Math.max(.25, MIN_PANE_WIDTH / (w.width - SPLITTER_WIDTH)); w.setWorkspace(v => ({ ...v, ratio: Math.max(min, Math.min(1 - min, v.ratio + (e.key === 'ArrowRight' ? 0.025 : -0.025))) })) } }}><span /></div> : null} />)}
      {splitDrop.preview.inside && <SplitDropPreview side={previewSide} label={splitDrop.preview.label} blocked={splitDrop.blocked} width={w.width} split={w.workspace.split} ratio={w.workspace.ratio} onDrop={splitDrop.drop} />}
    </main>{w.inspector && (w.overlay?.kind === 'preview' ? <div className="inspector-placeholder" aria-hidden="true" /> : <Inspector />)}</div></div>
    {w.assetTransfer && <div className={`asset-transfer-ghost ${w.assetTransfer.targetLabel ? 'has-target' : ''}`} data-testid="asset-transfer-ghost" style={{ left: w.assetTransfer.x + 14, top: w.assetTransfer.y + 14 }} aria-hidden="true">
      {w.assetTransfer.thumbnail && <img src={w.assetTransfer.thumbnail} alt="" />}
      <div><strong>{w.assetTransfer.label}</strong><span>{w.assetTransfer.targetLabel ? `添加到「${w.assetTransfer.targetLabel}」` : '拖到其他画板或导航模块'}</span></div>
    </div>}
    {w.notice && <div className="notice" role="status"><Check size={15} /><span>{w.notice}</span><IconButton label="关闭提示" icon={X} onClick={() => w.setNotice('')} /></div>}
    {w.saveState === 'failed' && <div className="save-error" role="alert"><CircleAlert size={15} /><span>{w.saveError}</span><Button size="sm" variant="outline" onClick={() => w.setWorkspace(v => ({ ...v }))}>重试保存</Button></div>}
    <Overlays />
  </div>
}

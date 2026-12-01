/**
 * [INPUT]: 依赖 useWorkbench、shared/demo、shared/workspace 与 Base UI Dialog。
 * [OUTPUT]: 提供 Overlays 模态预览/设置/设计系统展示页，以及可拖动搜索/插入浮窗。
 * [POS]: 辅助层拥有焦点隔离与返回；设置区区分桌面持久化素材库与临时网页预览。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState } from 'react'
import { ArrowRight, Check, CheckCheck, CircleCheck, GripHorizontal, ImagePlus, Search, ShieldCheck, StickyNote, Type } from 'lucide-react'
import type { PaneContext, PaneId } from '../../../shared/contracts'
import { visibleAssets } from '../../../shared/demo'
import { navigate, updateContext } from '../../../shared/workspace'
import { useWorkbench } from '../hooks/useWorkbench'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { IconButton } from './controls'
import { DesignSystem } from './DesignSystem'
import { InteractionSettings } from './InteractionSettings'
import { AssetPreview } from './AssetPreview'

export function Overlays() {
  const w = useWorkbench(), overlay = w.overlay
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null)
  if (!overlay) return null
  const floating = overlay.kind === 'search' || overlay.kind === 'insert'
  function dragStart(event: React.PointerEvent) {
    if ((event.target as HTMLElement).closest('button,input')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { ...position, startX: event.clientX, startY: event.clientY }
  }
  const preview = overlay.kind === 'preview' ? overlay : null
  const asset = preview ? w.content.assets.find(a => a.id === preview.ids[preview.index]) : null
  const board = overlay.kind === 'insert' ? w.content.boards.find(b => b.id === overlay.boardId) : null
  return <Dialog open onOpenChange={(open, details) => { if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return } if (!open) { setPosition({ x: 0, y: 0 }); w.closeOverlay() } }} modal={!floating} disablePointerDismissal={floating}>
    <DialogContent showOverlay={!floating} className={`overlay-content overlay-${overlay.kind} ${floating ? 'floating-panel' : ''} ${preview && w.inspector ? 'has-details' : ''}`} style={floating ? { transform: `translate(${position.x}px, ${position.y}px)` } : undefined} onKeyDownCapture={event => {
      // 提示不能多吞一次返回键；嵌套菜单仍先处理自己的 Escape。
      if ((event.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]')) return
      if (event.key !== 'Escape' || event.nativeEvent.isComposing || document.querySelector('[role="menu"]') || (event.target as HTMLElement).closest('[role="dialog"]') !== event.currentTarget) return
      event.preventDefault(); event.stopPropagation(); setPosition({ x: 0, y: 0 }); w.closeOverlay()
    }} finalFocus={false} onKeyDown={event => {
      if (event.nativeEvent.isComposing || (event.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]')) return
      if (preview && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault(); event.stopPropagation()
        const index = (preview.index + (event.key === 'ArrowRight' ? 1 : -1) + preview.ids.length) % preview.ids.length
        w.openOverlay({ ...preview, index })
      }
      if (preview && event.key === ' ') { event.preventDefault(); w.closeOverlay() }
    }}>
      <DialogHeader className={overlay.kind === 'design' ? 'ds-dialog-heading' : floating ? 'floating-heading' : ''} onPointerDown={floating ? dragStart : undefined} onPointerMove={floating ? event => { const value = drag.current; if (value) setPosition({ x: Math.max(-400, Math.min(400, value.x + event.clientX - value.startX)), y: Math.max(-200, Math.min(300, value.y + event.clientY - value.startY)) }) } : undefined} onPointerUp={() => { drag.current = null }}>
        <DialogTitle>{overlay.kind === 'preview' ? asset?.name ?? '素材不可用' : overlay.kind === 'settings' ? '工作空间设置' : overlay.kind === 'design' ? '设计系统' : overlay.kind === 'search' ? '搜索素材' : `插入 · ${board?.name ?? '目标板不可用'}`}{floating && <GripHorizontal size={14} />}</DialogTitle>
        <DialogDescription>{overlay.kind === 'preview' ? `${preview!.index + 1} / ${preview!.ids.length} · 打开时的结果快照` : overlay.kind === 'settings' ? '当前运行环境、设置状态与阶段能力。' : overlay.kind === 'design' ? '与工作台共用的语义 token、组件和交互状态。' : overlay.kind === 'search' ? '固定在发起窗格与资源范围，切换焦点不会改变目标。' : '目标固定为标题所示画板，不随另一栏焦点变化。'}</DialogDescription>
      </DialogHeader>
      {preview && <AssetPreview />}
      {overlay.kind === 'settings' && <div className="settings-body"><InteractionSettings />{w.health ? <><div className="connection-card"><span className="connection-icon"><ShieldCheck size={23} /></span><div><strong>桌面连接正常</strong><span>真实 IPC 已接通 · {w.health.sandbox ? '渲染进程已沙箱隔离' : '沙箱状态异常'}</span></div><CircleCheck size={18} /></div><dl className="settings-grid"><div><dt>运行环境</dt><dd>{w.health.platform} · {w.health.arch}</dd></div><div><dt>Electron</dt><dd>{w.health.electron}</dd></div><div><dt>Chromium / Node</dt><dd>{w.health.chromium} / {w.health.node}</dd></div><div><dt>工作空间设置</dt><dd>{w.saveState === 'saved' ? '已保存' : w.saveState === 'temporary' ? '临时浏览，不写入' : w.saveState === 'failed' ? '保存失败' : '保存中'}</dd></div>{w.libraryPath && <div><dt>本地素材库</dt><dd title={w.libraryPath}>{w.content.assets.filter(a => !a.trashedAt).length} 项素材 · {w.content.folders.length} 个文件夹</dd></div>}</dl></> : <div className="settings-section"><h3>网页预览</h3><Badge variant="outline">未连接桌面能力</Badge><p>此页面复用桌面界面，仅运行演示内容。设置和编辑只在当前页面内存中，刷新后重置；不会读写桌面工作空间。</p></div>}{w.persistentLibrary && <div className="settings-section"><h3>素材库备份与恢复</h3><p>备份会生成一致时点的 SQLite 快照、全部托管原件与 SHA-256 校验清单。恢复前会逐文件核对摘要，并在切换前自动保留当前库副本。</p><div className="settings-actions"><Button size="sm" variant="outline" onClick={() => void w.backupLibrary()}>创建备份</Button><Button size="sm" variant="outline" onClick={() => void w.restoreLibrary()}>从备份恢复</Button></div></div>}<div className="settings-section"><h3>导航显示</h3><Button variant="outline" className="navigation-preference" aria-pressed={w.separateSmartFolders} onClick={() => w.setSeparateSmartFolders(value => !value)}><span>单独显示智能文件夹分组</span><span>{w.separateSmartFolders ? '已开启' : '已关闭'}</span></Button><p>默认与文件夹合并显示。此显示偏好仅本次运行生效。</p></div><div className="settings-section"><h3>当前阶段</h3><Badge variant="secondary">{w.persistentLibrary ? '阶段 2 · 本地素材库' : '阶段 1 · 桌面骨架'}</Badge><p>{w.persistentLibrary ? '素材、文件夹、标签、用途、待整理与回收站已通过 SQLite + 托管复制目录持久化保存；原路径文件不被修改。画板仍为演示画布。' : w.health ? '临时浏览模式，未写入本地设置。' : '可体验三模块、分栏、画板与设计系统。真实桌面导入、SQLite 持久化与备份请在 Mac 应用中验证。'}</p></div><div className="settings-section"><h3>能力边界</h3><p>生产白板引擎、Eagle 迁库、网页收藏、设计软件外拖、打包签名与 AI 属于后续阶段，尚未接入。</p><p>采用 Vercel 风格中性色与 4px 间距基准，浅色与深色共用组件规范。</p></div></div>}
      {overlay.kind === 'design' && <DesignSystem />}
      {overlay.kind === 'search' && <SearchPanel pane={overlay.pane} scope={overlay.scope!} />}
      {overlay.kind === 'insert' && (board ? <InsertPanel pane={overlay.pane} boardId={overlay.boardId} /> : <div className="empty-state">目标画板已不可用，未写入其他画板。</div>)}
    </DialogContent>
  </Dialog>
}

function SearchPanel({ pane, scope }: { pane: PaneId; scope: PaneContext }) {
  const w = useWorkbench(), [query, setQuery] = useState(scope.query)
  const results = visibleAssets(w.content, { ...scope, query })
  return <div className="search-panel"><div className="search-field"><Search size={15} /><Input autoFocus aria-label="搜索浮窗关键词" placeholder="名称、标签、文件夹…" value={query} onChange={event => setQuery(event.target.value)} /></div><div className="float-scope">范围：{scope.module === 'inbox' ? '待整理' : scope.module === 'workbench' ? '当前画板引用' : '素材库'} · {pane === 'left' ? '左' : '右'}窗格 · {results.length} 项</div><div className="search-results">{results.map(asset => <Button key={asset.id} variant="ghost" className="search-result" onClick={() => {
    w.setWorkspace(v => updateContext(navigate(v, pane, scope.module, scope.resourceId), pane, { query, view: scope.module === 'workbench' ? 'grid' : scope.view, selected: scope.selected.filter(id => results.some(result => result.id === id)) }))
    w.openOverlay({ kind: 'preview', pane, ids: results.map(a => a.id), index: results.findIndex(a => a.id === asset.id) })
  }}><img src={asset.thumbnail} alt="" /><span>{asset.name}<small>{asset.tags.join(' · ')}</small></span><ArrowRight size={14} /></Button>)}{!results.length && <p className="float-empty">没有匹配项，试试其他关键词。</p>}</div></div>
}

function InsertPanel({ pane, boardId }: { pane: PaneId; boardId: string }) {
  const w = useWorkbench(), [selected, setSelected] = useState<string[]>([])
  function note(type: 'note' | 'text') {
    w.navigatePane(pane, 'workbench', boardId); w.closeOverlay()
    requestAnimationFrame(() => w.createNote(pane, type))
  }
  return <div className="insert-panel"><div className="insert-kinds"><Button variant="outline" onClick={() => note('note')}><StickyNote size={17} />便签</Button><Button variant="outline" onClick={() => note('text')}><Type size={17} />文字</Button></div><div className="section-heading"><span>从演示库添加</span><ImagePlus size={14} /></div><div className="insert-assets">{w.content.assets.map(asset => <Button key={asset.id} variant="ghost" className={`insert-asset ${selected.includes(asset.id) ? 'is-selected' : ''}`} aria-label={`插入选择 ${asset.name}`} aria-pressed={selected.includes(asset.id)} onClick={() => setSelected(ids => ids.includes(asset.id) ? ids.filter(id => id !== asset.id) : [...ids, asset.id])}><img src={asset.image} alt={asset.name} />{selected.includes(asset.id) && <Check size={16} />}</Button>)}</div><div className="insert-footer"><span>{selected.length ? `已选 ${selected.length} 项` : '添加的是引用，原素材保留'}</span><Button size="sm" disabled={!selected.length} onClick={() => { w.addToBoard(pane, boardId, selected); setSelected([]) }}><CheckCheck size={14} />加入画板</Button></div></div>
}

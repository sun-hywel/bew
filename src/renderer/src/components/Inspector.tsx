/**
 * [INPUT]: 焦点窗格的独立查看目标、预览当前帧、白板对象与库历史。
 * [OUTPUT]: Inspector 全局属性栏；名称/用途编辑始终绑定素材 ID。
 * [POS]: Workspace 的唯一属性检查器；在工作区和大图预览之间唯一挂载；批量选择不决定查看目标。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, Undo2, X } from 'lucide-react'
import type { DemoAsset } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { IconButton } from './controls'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function Inspector() {
  const w = useWorkbench(), preview = w.overlay?.kind === 'preview' ? w.overlay : null
  const pane = preview?.pane ?? w.workspace.activePane, c = w.workspace.panes[pane].current
  const board = w.content.boards.find(b => b.id === c.resourceId)
  const item = !preview && c.view === 'canvas' && c.selected.length === 1 ? board?.items.find(i => i.id === c.selected[0]) : undefined
  const assetId = preview ? preview.ids[preview.index] : c.view === 'canvas' ? item?.assetId : w.inspected[pane]
  const asset = w.content.assets.find(a => a.id === assetId)
  const scope = board?.name ?? (c.module === 'inbox' ? '待整理' : c.module === 'trash' ? '回收站' : c.module === 'library' ? '素材库' : '工作台')
  return <aside id="workbench-inspector" className="inspector" aria-label="属性检查器" data-history-domain="library" data-source-pane={pane} data-asset-id={asset?.id}>
    <div className="inspector-heading"><div><strong>属性</strong><small>{pane === 'left' ? '左侧' : '右侧'}窗格 · {scope}</small></div><div>
      {!w.persistentLibrary && <IconButton label="撤销整理" icon={Undo2} disabled={!w.histories.library?.past.length} onClick={() => w.history('undo', 'library')} />}
      <IconButton label="关闭属性" icon={X} onClick={() => { w.setInspector(false); document.querySelector<HTMLElement>(preview ? '[data-preview-details-trigger]' : `[data-pane="${pane}"]`)?.focus() }} />
    </div></div>
    <div className="inspector-body">{asset ? <>
      {!preview && <div className="inspector-image"><img src={asset.thumbnail} alt={asset.name} /></div>}
      <AssetName key={asset.id} asset={asset} />
      <AssetPurpose asset={asset} />
      <dl className="property-list"><div><dt>尺寸</dt><dd>{asset.width} × {asset.height}</dd></div><div><dt>格式</dt><dd>{asset.format}</dd></div><div><dt>大小</dt><dd>{formatBytes(asset.byteSize)}</dd></div><div><dt>来源</dt><dd>{asset.source}</dd></div><div><dt>权利记录</dt><dd>未知 · 未核验</dd></div><div><dt>待整理</dt><dd>{asset.inbox ? '是' : '否'}</dd></div>{asset.trashedAt && <div><dt>状态</dt><dd>回收站</dd></div>}{item && <div><dt>板内实例</dt><dd>{Math.round(item.x)}, {Math.round(item.y)}</dd></div>}</dl>
      <div className="property-field"><span className="field-label">标签</span><div className="tag-list">{asset.tags.length ? asset.tags.map(tag => <span className="tag" key={tag}>{tag}</span>) : <span className="muted">暂无标签</span>}</div></div>
      <p className="inspector-footnote">{w.persistentLibrary ? '资料已保存到本地 SQLite 素材库。' : '演示资料编辑仅本次运行。'}</p>
    </> : <><div className="property-field"><span className="field-label">当前资源</span><strong>{scope}</strong></div><p className="muted">{c.view === 'canvas' ? '选择一个图片对象查看资料。' : '点击图片右下角的详情按钮，查看来源、用途与资料。'}</p>{board && <dl className="property-list"><div><dt>图片实例</dt><dd>{board.items.filter(i => i.type === 'image').length}</dd></div><div><dt>内容保存</dt><dd>仅本次演示</dd></div></dl>}</>}</div>
  </aside>
}

function AssetName({ asset }: { asset: DemoAsset }) {
  const w = useWorkbench(), [name, setName] = useState(asset.name), draft = useRef(asset.name), dirty = useRef(false)
  function change(value: string) { draft.current = value; dirty.current = true; setName(value) }
  function reset(value: string) { draft.current = value; dirty.current = false; setName(value) }
  function save() {
    const value = draft.current.trim(), content = w.contentRef.current
    if (!dirty.current || !value) return
    dirty.current = false
    if (content.assets.find(a => a.id === asset.id)?.name === value) return
    void w.updateAsset({ id: asset.id, name: value })
  }
  useEffect(() => { reset(asset.name) }, [asset.name])
  // 切换目标或关闭时，草稿只写回这个组件绑定的素材。
  useEffect(() => () => save(), [asset.id])
  return <form onSubmit={event => { event.preventDefault(); save() }}>
    <label htmlFor="inspector-asset-name">素材名称</label>
    <Input id="inspector-asset-name" value={name} onChange={event => change(event.target.value)} aria-invalid={!name.trim()} onBlur={save} onKeyDown={event => {
      if (event.nativeEvent.isComposing) { if (event.key === 'Enter') event.preventDefault(); return }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); reset(asset.name) }
    }} />{!name.trim() && <p className="field-error">名称不能为空</p>}
  </form>
}

function AssetPurpose({ asset }: { asset: DemoAsset }) {
  const w = useWorkbench()
  function toggle(purpose: DemoAsset['purposes'][number]) {
    const next = asset.purposes.includes(purpose) ? asset.purposes.filter(p => p !== purpose) : [...asset.purposes, purpose]
    void w.updateAsset({ id: asset.id, purposes: next })
  }
  return <div className="property-field"><span className="field-label">用途</span><div className="purpose-options">{(['reference', 'usable'] as const).map(purpose => <Button key={purpose} variant={asset.purposes.includes(purpose) ? 'secondary' : 'outline'} size="sm" aria-pressed={asset.purposes.includes(purpose)} onClick={() => toggle(purpose)}>{purpose === 'reference' ? '参考' : '可用'}{asset.purposes.includes(purpose) && <Check size={12} />}</Button>)}</div><small>用途不代表版权许可</small></div>
}

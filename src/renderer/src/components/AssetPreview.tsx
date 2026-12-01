/**
 * [INPUT]: 预览结果快照、当前图片、共享属性栏开关与设计系统控件。
 * [OUTPUT]: AssetPreview 的大图、前后导航与当前图片详情。
 * [POS]: Overlays 的预览内容；内嵌唯一 Inspector，翻图不修改批量选择。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { useWorkbench } from '../hooks/useWorkbench'
import { Inspector } from './Inspector'
import { IconButton } from './controls'
import { Button } from './ui/button'

export function AssetPreview() {
  const w = useWorkbench(), preview = w.overlay
  if (preview?.kind !== 'preview') return null
  const asset = w.content.assets.find(a => a.id === preview.ids[preview.index])
  const step = (offset: number) => w.openOverlay({ ...preview, index: (preview.index + offset + preview.ids.length) % preview.ids.length })
  return <div className="preview-layout"><div className="preview-main">
    <div className="preview-stage">{asset ? <img src={asset.image} alt={asset.name} /> : <span>原素材不可用</span>}
      <div className="preview-arrow preview-prev"><IconButton label="上一张" icon={ArrowLeft} onClick={() => step(-1)} /></div>
      <div className="preview-arrow preview-next"><IconButton label="下一张" icon={ArrowRight} onClick={() => step(1)} /></div>
    </div>
    <div className="preview-footer"><span>{asset?.width} × {asset?.height} · {asset?.format ?? 'IMAGE'} · {w.persistentLibrary ? '受管原件' : '演示图片'}</span><span>权利记录未知 · 用途不代表许可</span>
      <Button size="sm" variant="ghost" data-preview-details-trigger aria-label="查看图片详情" aria-expanded={w.inspector} aria-controls="workbench-inspector" onClick={() => w.setInspector(value => !value)}><Info size={15} />详情</Button>
      <kbd>Esc 返回</kbd>
    </div>
  </div>{w.inspector && <Inspector />}</div>
}

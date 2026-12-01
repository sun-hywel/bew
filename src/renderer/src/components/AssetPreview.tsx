/**
 * [INPUT]: 预览结果快照、当前图片、共享属性栏开关与 @cloudflare/kumo 控件。
 * [OUTPUT]: AssetPreview 的大图、前后导航与当前图片详情。
 * [POS]: Overlays 的预览内容；内嵌唯一 Inspector，翻图不修改批量选择。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { Button } from '@cloudflare/kumo'
import { useWorkbench } from '../hooks/useWorkbench'
import { Inspector } from './Inspector'
import { IconButton } from './controls'

export function AssetPreview() {
  const w = useWorkbench()
  const preview = w.overlay
  if (preview?.kind !== 'preview') return null
  const asset = w.content.assets.find(a => a.id === preview.ids[preview.index])
  const step = (offset: number) =>
    w.openOverlay({ ...preview, index: (preview.index + offset + preview.ids.length) % preview.ids.length })

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="relative flex min-h-[340px] flex-1 items-center justify-center overflow-hidden rounded-lg bg-kumo-recessed p-4">
          {asset ? (
            <img src={asset.image} alt={asset.name} className="max-h-[65vh] max-w-full rounded object-contain shadow-sm" />
          ) : (
            <span className="text-xs text-kumo-subtle">原素材不可用</span>
          )}
          <div className="absolute left-3 top-1/2 -translate-y-1/2">
            <IconButton label="上一张" icon={ArrowLeft} className="bg-kumo-base/90 shadow-xs" onClick={() => step(-1)} />
          </div>
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <IconButton label="下一张" icon={ArrowRight} className="bg-kumo-base/90 shadow-xs" onClick={() => step(1)} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kumo-subtle">
          <span className="tabular-nums">
            {asset?.width} × {asset?.height} · {asset?.format ?? 'IMAGE'} · {w.persistentLibrary ? '受管原件' : '演示图片'}
          </span>
          <span>权利记录未知 · 用途不代表许可</span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              data-preview-details-trigger
              aria-label="查看图片详情"
              aria-expanded={w.inspector}
              aria-controls="workbench-inspector"
              onClick={() => w.setInspector(value => !value)}
            >
              <Info size={15} className="mr-1" />详情
            </Button>
            <kbd className="rounded border border-kumo-line px-1.5 py-0.5 text-[11px] text-kumo-subtle">Esc 返回</kbd>
          </div>
        </div>
      </div>
      {w.inspector && <Inspector embedded />}
    </div>
  )
}

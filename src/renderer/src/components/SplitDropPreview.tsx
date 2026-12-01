/**
 * [INPUT]: 临时拖放预览、实际区域宽度、分栏比例与提交处理器。
 * [OUTPUT]: SplitDropPreview 半屏落点、空间提示与中心取消区。
 * [POS]: Workspace 的轻量反馈层；不创建真实窗格或修改素材。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { CSSProperties, DragEvent } from 'react'
import { ArrowLeft, ArrowRight, Columns2, PanelLeftClose } from 'lucide-react'
import type { PaneId } from '../../../shared/contracts'
import { MIN_SPLIT_WIDTH } from '../hooks/useSplitDrop'
import { cn } from '../lib/utils'

export function SplitDropPreview({
  side,
  label,
  blocked,
  width,
  split,
  ratio,
  onDrop,
}: {
  side: PaneId | null
  label: string
  blocked: boolean
  width: number
  split: boolean
  ratio: number
  onDrop: (event: DragEvent, side: PaneId) => void
}) {
  const previewStyle: CSSProperties = split
    ? side === 'left'
      ? { width: `calc((100% - 8px) * ${ratio} - 16px)` }
      : { width: `calc((100% - 8px) * ${1 - ratio} - 16px)` }
    : {}

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 z-30 flex items-center justify-center',
        blocked && 'bg-kumo-canvas/75 backdrop-blur-xs',
      )}
      data-testid="split-drop-preview"
      data-side={side ?? 'none'}
    >
      {blocked ? (
        <div
          className="flex max-w-xs flex-col items-center gap-1.5 rounded-xl border border-kumo-line bg-kumo-base px-6 py-5 text-center shadow-lg"
          role="status"
        >
          <PanelLeftClose size={22} className="text-kumo-subtle" />
          <strong className="text-sm font-semibold text-kumo-strong">加宽窗口即可分屏</strong>
          <span className="text-xs text-kumo-subtle">
            内容区需要 {MIN_SPLIT_WIDTH}px，当前 {Math.round(width)}px
          </span>
          <small className="text-[11px] text-kumo-inactive">松手或按 Esc 取消，当前内容保持原位</small>
        </div>
      ) : (
        <>
          {(['left', 'right'] as const).map(target => (
            <div
              key={target}
              className={cn(
                'pointer-events-auto absolute inset-y-0 w-[26%]',
                target === 'left' ? 'left-0' : 'right-0',
              )}
              data-testid={`split-drop-${target}`}
              onDragOver={event => {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
              }}
              onDrop={event => onDrop(event, target)}
            />
          ))}
          <div className="pointer-events-none absolute inset-y-2 left-2 w-[calc(50%-12px)] rounded-lg border border-dashed border-kumo-line/70" />
          <div className="pointer-events-none absolute inset-y-2 right-2 w-[calc(50%-12px)] rounded-lg border border-dashed border-kumo-line/70" />
          <div
            className={cn(
              'pointer-events-none absolute inset-y-2 flex w-[calc(50%-12px)] flex-col items-center justify-center gap-2 rounded-xl border-2 border-kumo-brand bg-kumo-info-tint/90 text-center shadow-lg transition-opacity',
              side === 'left' && 'left-2 opacity-100',
              side === 'right' && 'right-2 opacity-100',
              !side && 'opacity-0',
            )}
            style={previewStyle}
            aria-hidden={!side}
          >
            <span className="grid size-11 place-items-center rounded-xl bg-kumo-base text-kumo-brand shadow-xs">
              <Columns2 size={22} />
            </span>
            <strong className="text-sm font-semibold text-kumo-strong">{label}</strong>
            <span className="flex items-center gap-1 text-xs text-kumo-default">
              {side === 'left' ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}
              {split ? `替换${side === 'left' ? '左' : '右'}侧视图` : `在${side === 'left' ? '左' : '右'}侧分屏打开`}
            </span>
            <small className="text-[11px] text-kumo-subtle">松手打开</small>
          </div>
          <div
            className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-kumo-line bg-kumo-base/95 px-3.5 py-1.5 text-xs text-kumo-default shadow-md"
            role="status"
          >
            {side ? '松手确认 · Esc 取消' : '拖到左侧或右侧分屏 · 中间松手取消'}
          </div>
        </>
      )}
    </div>
  )
}

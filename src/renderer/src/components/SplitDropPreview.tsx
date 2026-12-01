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

export function SplitDropPreview({ side, label, blocked, width, split, ratio, onDrop }: { side: PaneId | null; label: string; blocked: boolean; width: number; split: boolean; ratio: number; onDrop: (event: DragEvent, side: PaneId) => void }) {
  const previewStyle: CSSProperties = split ? side === 'left' ? { width: `calc((100% - 8px) * ${ratio} - 16px)` } : { width: `calc((100% - 8px) * ${1 - ratio} - 16px)` } : {}
  return <div className={`edge-targets split-drop-overlay ${blocked ? 'is-blocked' : ''}`} data-testid="split-drop-preview" data-side={side ?? 'none'}>
    {blocked ? <div className="split-drop-message" role="status"><PanelLeftClose size={22} /><strong>加宽窗口即可分屏</strong><span>内容区需要 {MIN_SPLIT_WIDTH}px，当前 {Math.round(width)}px</span><small>松手或按 Esc 取消，当前内容保持原位</small></div> : <>
      {(['left', 'right'] as const).map(target => <div key={target} className={`edge-target edge-${target}`} data-testid={`split-drop-${target}`} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' }} onDrop={event => onDrop(event, target)} />)}
      <div className="split-drop-outline split-drop-outline-left" /><div className="split-drop-outline split-drop-outline-right" />
      <div className={`split-drop-card ${side ? `is-active is-${side}` : ''}`} style={previewStyle} aria-hidden={!side}>
        <span className="split-drop-icon"><Columns2 size={24} /></span><strong>{label}</strong><span>{side === 'left' ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}{split ? `替换${side === 'left' ? '左' : '右'}侧视图` : `在${side === 'left' ? '左' : '右'}侧分屏打开`}</span><small>松手打开</small>
      </div>
      <div className="split-drop-hint" role="status">{side ? '松手确认 · Esc 取消' : '拖到左侧或右侧分屏 · 中间松手取消'}</div>
    </>}
  </div>
}

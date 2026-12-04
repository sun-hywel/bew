/**
 * [INPUT]: 依赖 useWorkbench、lib/context-display、shared/demo 与 PaneToolbar/AssetView/Canvas。
 * [OUTPUT]: 提供 Pane 单窗格容器，计算当前上下文标题与可见结果计数并挂载视图。
 * [POS]: 每个窗格的独立 UI 容器；全局属性检查器由 Workspace 统一装配。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Fragment, useMemo, type ReactNode } from 'react'
import { visibleAssets } from '../../../shared/demo'
import type { PaneId } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { describeContextTitle } from '../lib/context-display'
import { cn } from '../lib/utils'
import { PaneToolbar } from './PaneToolbar'
import { AssetView, BoardHome } from './AssetView'
import { Canvas } from './Canvas'

export function Pane({
  id,
  separator,
  splitPreviewSide = null,
  isReplacing = false,
}: {
  id: PaneId
  separator: ReactNode
  splitPreviewSide?: PaneId | null
  isReplacing?: boolean
}) {
  const w = useWorkbench()
  const c = w.workspace.panes[id].current
  const active = id === w.workspace.activePane
  const title = describeContextTitle(c, w.content.boards, w.content.folders)
  const results = useMemo(
    () => (c.view === 'boards' ? [] : visibleAssets(w.content, c)),
    [w.content, c.module, c.resourceId, c.query, c.purpose, c.filters, c.view],
  )

  return (
    <Fragment>
      <section
        className={cn(
          'pane @container relative flex min-h-0 min-w-0 flex-col bg-kumo-base outline-none transition-[transform,width,opacity] duration-200 ease-out',
          active && 'is-focused',
          splitPreviewSide === 'left' && 'w-1/2 translate-x-full border-l border-kumo-line',
          splitPreviewSide === 'right' && 'w-1/2 border-r border-kumo-line',
          isReplacing && 'opacity-25 scale-[0.985]',
        )}
        data-pane={id}
        data-testid={`pane-${id}`}
        aria-label={`${id === 'left' ? '左' : '右'}侧窗格 · ${title}`}
        tabIndex={-1}
        onPointerDownCapture={() => w.focusPane(id)}
        onFocusCapture={() => w.focusPane(id)}
      >
        {w.workspace.split && (
          <div
            className={cn(
              'pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 transition-colors',
              active ? 'bg-kumo-brand' : 'bg-transparent',
            )}
            aria-hidden="true"
          />
        )}
        <PaneToolbar
          pane={id}
          title={title}
          count={c.view === 'boards' ? w.content.boards.length : results.length}
        />
        <div className="pane-content relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {c.view === 'boards' ? <BoardHome pane={id} /> : c.view === 'canvas' ? <Canvas pane={id} /> : <AssetView pane={id} assets={results} />}
        </div>
      </section>
      {separator}
    </Fragment>
  )
}

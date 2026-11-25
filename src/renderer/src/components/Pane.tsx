/**
 * [INPUT]: 窗格会话、共享演示数据、工具栏与内容视图。
 * [OUTPUT]: Pane 集合/标签标题、结果计数、紧凑工具栏。
 * [POS]: 每个窗格独立 UI 容器；属性检查器由 Workspace 统一装配。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { Fragment, type ReactNode } from 'react'
import { folders, visibleAssets } from '../../../shared/demo'
import type { PaneId } from '../../../shared/contracts'
import { useWorkbench } from '../hooks/useWorkbench'
import { PaneToolbar } from './PaneToolbar'
import { AssetView, BoardHome } from './AssetView'
import { Canvas } from './Canvas'

export function Pane({ id, separator }: { id: PaneId; separator: ReactNode }) {
  const w = useWorkbench(), c = w.workspace.panes[id].current
  const active = id === w.workspace.activePane
  const title = c.module === 'workbench' ? w.content.boards.find(b => b.id === c.resourceId)?.name ?? '工作台' : c.module === 'inbox' ? '待整理' : folders.find(f => f.id === c.resourceId)?.name ?? (c.query.startsWith('#') ? `标签 · ${c.query.slice(1)}` : ({ reference: '参考素材', usable: '可用素材', unclassified: '未分类用途', all: '全部素材' })[c.purpose])
  const results = visibleAssets(w.content, c)
  return <Fragment><section className={`pane ${active ? 'is-focused' : ''}`} data-pane={id} data-testid={`pane-${id}`} aria-label={`${id === 'left' ? '左' : '右'}侧窗格 · ${title}`} tabIndex={-1} onPointerDownCapture={() => w.focusPane(id)} onFocusCapture={() => w.focusPane(id)}>
    <PaneToolbar pane={id} title={title} count={c.view === 'boards' ? w.content.boards.length : results.length} />
    <div className="pane-content">{c.view === 'boards' ? <BoardHome pane={id} /> : c.view === 'canvas' ? <Canvas pane={id} /> : <AssetView pane={id} />}</div>
  </section>{separator}</Fragment>
}


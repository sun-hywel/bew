/**
 * [INPUT]: 焦点窗格的独立查看目标、预览当前帧、白板对象、库历史与 @cloudflare/kumo 控件。
 * [OUTPUT]: Inspector 全局属性栏；名称/用途编辑始终绑定素材 ID。
 * [POS]: Workspace 的唯一属性检查器；在工作区和大图预览之间唯一挂载；批量选择不决定查看目标。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Undo2, X } from 'lucide-react'
import { Badge, Button, Input, Tooltip } from '@cloudflare/kumo'
import type { DemoAsset } from '../../../shared/demo'
import { useWorkbench } from '../hooks/useWorkbench'
import { cn } from '../lib/utils'
import { IconButton } from './controls'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function Inspector({ embedded = false }: { embedded?: boolean }) {
  const w = useWorkbench()
  const preview = w.overlay?.kind === 'preview' ? w.overlay : null
  const pane = preview?.pane ?? w.workspace.activePane
  const c = w.workspace.panes[pane].current
  const board = w.content.boards.find(b => b.id === c.resourceId)
  const item = !preview && c.view === 'canvas' && c.selected.length === 1 ? board?.items.find(i => i.id === c.selected[0]) : undefined
  const assetId = preview ? preview.ids[preview.index] : c.view === 'canvas' ? item?.assetId : w.inspected[pane]
  const asset = w.content.assets.find(a => a.id === assetId)
  const scope = board?.name ?? (c.module === 'inbox' ? '待整理' : c.module === 'trash' ? '回收站' : c.module === 'library' ? '素材库' : '工作台')

  return (
    <aside
      id="workbench-inspector"
      className={cn(
        'inspector z-10 flex w-[280px] shrink-0 flex-col border-l border-kumo-line bg-kumo-base text-kumo-default',
        embedded ? 'relative max-h-[min(72vh,700px)] ml-4' : 'max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:shadow-xl',
      )}
      aria-label="属性检查器"
      data-history-domain="library"
      data-source-pane={pane}
      data-asset-id={asset?.id}
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-kumo-line px-4">
        <div className="min-w-0">
          <strong className="block text-[13px] font-semibold text-kumo-strong">属性</strong>
          <small className="block truncate text-[11px] text-kumo-subtle">
            {pane === 'left' ? '左侧' : '右侧'}窗格 · {scope}
          </small>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!w.persistentLibrary && (
            <IconButton
              label="撤销整理"
              icon={Undo2}
              size="xs"
              disabled={!w.histories.library?.past.length}
              onClick={() => w.history('undo', 'library')}
            />
          )}
          <IconButton
            label="关闭属性"
            icon={X}
            size="xs"
            onClick={() => {
              w.setInspector(false)
              document.querySelector<HTMLElement>(preview ? '[data-preview-details-trigger]' : `[data-pane="${pane}"]`)?.focus()
            }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {asset ? (
          <div className="flex flex-col gap-5">
            {!preview && (
              <div className="flex h-[150px] items-center justify-center overflow-hidden rounded-lg bg-kumo-recessed">
                <img src={asset.thumbnail} alt={asset.name} className="size-full object-contain" />
              </div>
            )}
            <AssetName key={asset.id} asset={asset} />
            <AssetPurpose asset={asset} />
            <dl className="flex flex-col gap-2.5 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">尺寸</dt><dd className="tabular-nums text-kumo-default">{asset.width} × {asset.height}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">格式</dt><dd className="text-kumo-default">{asset.format}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">大小</dt><dd className="tabular-nums text-kumo-default">{formatBytes(asset.byteSize)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">来源</dt><dd className="truncate text-right text-kumo-default">{asset.source}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">权利记录</dt><dd className="text-kumo-default">未知 · 未核验</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">待整理</dt><dd className="text-kumo-default">{asset.inbox ? '是' : '否'}</dd></div>
              {asset.trashedAt && <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">状态</dt><dd className="text-kumo-danger">回收站</dd></div>}
              {item && <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">板内实例</dt><dd className="tabular-nums text-kumo-default">{Math.round(item.x)}, {Math.round(item.y)}</dd></div>}
            </dl>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-kumo-subtle">标签</span>
              <div className="flex flex-wrap gap-1.5">
                {asset.tags.length
                  ? asset.tags.map(tag => <Badge key={tag} variant="secondary">{tag}</Badge>)
                  : <span className="text-xs text-kumo-inactive">暂无标签</span>}
              </div>
            </div>
            {w.persistentLibrary && !asset.trashedAt && (
              <div className="flex flex-col gap-1.5">
                <Tooltip
                  content="按住此按钮拖进 Figma、Finder 或其他设计软件"
                  side="top"
                  render={
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full cursor-grab justify-center gap-1.5 active:cursor-grabbing"
                      aria-label="拖出到外部应用"
                      draggable
                      onDragStart={event => {
                        event.preventDefault()
                        w.startNativeDrag([asset.id])
                      }}
                    >
                      <ExternalLink size={13} />
                      <span>拖出到外部应用</span>
                    </Button>
                  }
                />
                <span className="text-[11px] text-kumo-subtle">提示：也可在网格中按住 ⌥ 直接拖图片。</span>
              </div>
            )}
            <p className="border-t border-kumo-hairline pt-3 text-[11px] leading-relaxed text-kumo-subtle">
              {w.persistentLibrary ? '资料已保存到本地 SQLite 素材库。' : '演示资料编辑仅本次运行。'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-kumo-subtle">当前资源</span>
              <strong className="text-sm font-semibold text-kumo-strong">{scope}</strong>
            </div>
            <p className="text-xs leading-relaxed text-kumo-subtle">
              {c.view === 'canvas' ? '选择一个图片对象查看资料。' : '点击图片右上角的详情按钮，查看来源、用途与资料。'}
            </p>
            {board && (
              <dl className="flex flex-col gap-2 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">图片实例</dt><dd className="tabular-nums">{board.items.filter(i => i.type === 'image').length}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-kumo-subtle">内容保存</dt><dd>{w.persistentLibrary ? '已持久化' : '仅本次演示'}</dd></div>
              </dl>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

function AssetName({ asset }: { asset: DemoAsset }) {
  const w = useWorkbench()
  const [name, setName] = useState(asset.name)
  const draft = useRef(asset.name)
  const dirty = useRef(false)

  function change(value: string) { draft.current = value; dirty.current = true; setName(value) }
  function reset(value: string) { draft.current = value; dirty.current = false; setName(value) }
  function save() {
    const value = draft.current.trim()
    const content = w.contentRef.current
    if (!dirty.current || !value) return
    dirty.current = false
    if (content.assets.find(a => a.id === asset.id)?.name === value) return
    void w.updateAsset({ id: asset.id, name: value })
  }

  useEffect(() => { reset(asset.name) }, [asset.name])
  // 切换目标或关闭时，草稿只写回这个组件绑定的素材。
  useEffect(() => () => save(), [asset.id])

  return (
    <form className="flex flex-col gap-1.5" onSubmit={event => { event.preventDefault(); save() }}>
      <label htmlFor="inspector-asset-name" className="text-xs font-medium text-kumo-subtle">素材名称</label>
      <Input
        id="inspector-asset-name"
        size="sm"
        value={name}
        variant={!name.trim() ? 'error' : 'default'}
        onChange={event => change(event.target.value)}
        aria-invalid={!name.trim()}
        onBlur={save}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) { if (event.key === 'Enter') event.preventDefault(); return }
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); reset(asset.name) }
        }}
      />
      {!name.trim() && <p className="text-[11px] text-kumo-danger">名称不能为空</p>}
    </form>
  )
}

function AssetPurpose({ asset }: { asset: DemoAsset }) {
  const w = useWorkbench()
  function toggle(purpose: DemoAsset['purposes'][number]) {
    const next = asset.purposes.includes(purpose) ? asset.purposes.filter(p => p !== purpose) : [...asset.purposes, purpose]
    void w.updateAsset({ id: asset.id, purposes: next })
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-kumo-subtle">用途</span>
      <div className="flex flex-wrap gap-2">
        {(['reference', 'usable'] as const).map(purpose => {
          const active = asset.purposes.includes(purpose)
          return (
            <Button
              key={purpose}
              variant={active ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={active}
              onClick={() => toggle(purpose)}
            >
              {purpose === 'reference' ? '参考' : '可用'}
              {active && <Check size={12} className="ml-1" />}
            </Button>
          )
        })}
      </div>
      <small className="text-[11px] text-kumo-subtle">用途不代表版权许可</small>
    </div>
  )
}

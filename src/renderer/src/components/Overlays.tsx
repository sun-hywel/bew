/**
 * [INPUT]: 依赖 useWorkbench、shared/demo、shared/workspace 与 @cloudflare/kumo Dialog / Button / Input / Badge / Switch。
 * [OUTPUT]: 提供 Overlays 模态预览/设置/设计系统展示页，以及可拖动搜索/插入浮窗。
 * [POS]: 辅助层拥有焦点隔离与返回；设置区区分桌面持久化素材库与临时网页预览。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, CheckCheck, CircleCheck, GripHorizontal, ImagePlus, Search, ShieldCheck, StickyNote, Type, X } from 'lucide-react'
import { Badge, Button, Dialog, InputGroup, Switch } from '@cloudflare/kumo'
import { Dialog as DialogPrimitive } from '@cloudflare/kumo/primitives'
import type { PaneContext, PaneId } from '../../../shared/contracts'
import { visibleAssets } from '../../../shared/demo'
import { navigate, updateContext } from '../../../shared/workspace'
import { useWorkbench } from '../hooks/useWorkbench'
import { cn } from '../lib/utils'
import { DesignSystem } from './DesignSystem'
import { InteractionSettings } from './InteractionSettings'
import { AssetPreview } from './AssetPreview'

export function Overlays() {
  const w = useWorkbench()
  const overlay = w.overlay
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [migratingEagle, setMigratingEagle] = useState(false)
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null)
  const preview = overlay?.kind === 'preview' ? overlay : null

  useEffect(() => {
    if (!preview) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable="true"],[role="menu"]')) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        event.stopPropagation()
        const delta = event.key === 'ArrowRight' ? 1 : -1
        const index = (preview.index + delta + preview.ids.length) % preview.ids.length
        w.openOverlay({ ...preview, index })
        return
      }
      if (event.key === ' ' && !(target instanceof HTMLElement && target.closest('button,[role="button"]'))) {
        event.preventDefault()
        w.closeOverlay()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [preview, w])

  if (!overlay) return null

  const floating = overlay.kind === 'search' || overlay.kind === 'insert'
  const asset = preview ? w.content.assets.find(a => a.id === preview.ids[preview.index]) : null
  const board = overlay.kind === 'insert' ? w.content.boards.find(b => b.id === overlay.boardId) : null

  function dragStart(event: React.PointerEvent) {
    if ((event.target as HTMLElement).closest('button,input')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { ...position, startX: event.clientX, startY: event.clientY }
  }

  const handleKeyDownCapture = (event: React.KeyboardEvent) => {
    if ((event.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]')) return
    if (
      event.key !== 'Escape' ||
      event.nativeEvent.isComposing ||
      document.querySelector('[role="menu"]') ||
      (event.target as HTMLElement).closest('[role="dialog"]') !== event.currentTarget
    ) return
    event.preventDefault()
    event.stopPropagation()
    setPosition({ x: 0, y: 0 })
    w.closeOverlay()
  }

  const titleText =
    overlay.kind === 'preview'
      ? asset?.name ?? '素材不可用'
      : overlay.kind === 'settings'
        ? '工作空间设置'
        : overlay.kind === 'design'
          ? '设计系统'
          : overlay.kind === 'search'
            ? '搜索素材'
            : `插入 · ${board?.name ?? '目标板不可用'}`

  const descText =
    overlay.kind === 'preview'
      ? `${preview!.index + 1} / ${preview!.ids.length} · 打开时的结果快照`
      : overlay.kind === 'settings'
        ? '当前运行环境、设置状态与阶段能力。'
        : overlay.kind === 'design'
          ? '基于 @cloudflare/kumo 与 Tailwind CSS v4 的组件库与语义 token。'
          : overlay.kind === 'search'
            ? '固定在发起窗格与资源范围，切换焦点不会改变目标。'
            : '目标固定为标题所示画板，不随另一栏焦点变化。'

  if (floating) {
    return (
      <DialogPrimitive.Root
        open
        modal={false}
        disablePointerDismissal
        onOpenChange={(open, details) => {
          if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return }
          if (!open) { setPosition({ x: 0, y: 0 }); w.closeOverlay() }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Popup
            finalFocus={false}
            className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100vh-48px)] w-[400px] max-w-[calc(100vw-48px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-kumo-line bg-kumo-base p-4 text-kumo-default shadow-2xl outline-none"
            style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
            onKeyDownCapture={handleKeyDownCapture}
          >
            <div
              className="flex cursor-move items-start justify-between gap-3 touch-none"
              onPointerDown={dragStart}
              onPointerMove={event => {
                const value = drag.current
                if (value) {
                  setPosition({
                    x: Math.max(-400, Math.min(400, value.x + event.clientX - value.startX)),
                    y: Math.max(-200, Math.min(300, value.y + event.clientY - value.startY)),
                  })
                }
              }}
              onPointerUp={() => { drag.current = null }}
            >
              <div className="min-w-0">
                <DialogPrimitive.Title className="flex items-center gap-2 text-sm font-semibold text-kumo-strong">
                  <span>{titleText}</span>
                  <GripHorizontal size={14} className="text-kumo-subtle" />
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-kumo-subtle">
                  {descText}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                render={
                  <Button variant="ghost" size="xs" shape="square" aria-label="关闭窗口">
                    <X size={15} />
                  </Button>
                }
              />
            </div>
            {overlay.kind === 'search' && <SearchPanel pane={overlay.pane} scope={overlay.scope!} />}
            {overlay.kind === 'insert' && (
              board
                ? <InsertPanel pane={overlay.pane} boardId={overlay.boardId} />
                : <div className="py-8 text-center text-xs text-kumo-subtle">目标画板已不可用，未写入其他画板。</div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    )
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open, details) => {
        if (details.event instanceof KeyboardEvent && details.event.isComposing) { details.cancel(); return }
        if (!open) { setPosition({ x: 0, y: 0 }); w.closeOverlay() }
      }}
    >
      <Dialog
        className={cn(
          'flex max-h-[calc(100vh-48px)] flex-col overflow-hidden p-0',
          overlay.kind === 'design' && 'h-[min(86vh,820px)] w-[min(94vw,1160px)] sm:w-[min(94vw,1160px)] max-w-none',
          overlay.kind === 'preview' && (w.inspector ? 'w-[min(94vw,1160px)] sm:w-[min(94vw,1160px)] max-w-none' : 'w-[min(90vw,880px)] sm:w-[min(90vw,880px)] max-w-none'),
          overlay.kind === 'settings' && 'w-[min(92vw,560px)] sm:w-[min(92vw,560px)]',
        )}
      >
        <div
          className="flex min-h-0 flex-1 flex-col"
          onKeyDownCapture={handleKeyDownCapture}
        >
          <div
            className={cn(
              'flex shrink-0 items-start justify-between gap-3 border-b border-kumo-hairline px-6 py-4',
              overlay.kind === 'design' && 'sr-only',
            )}
          >
            <div className="min-w-0">
              <Dialog.Title className="truncate text-base font-semibold text-kumo-strong">{titleText}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-kumo-subtle">{descText}</Dialog.Description>
            </div>
            <Dialog.Close
              render={
                <Button variant="ghost" size="sm" shape="square" aria-label="关闭窗口">
                  <X size={16} />
                </Button>
              }
            />
          </div>

          {preview && (
            <div className="flex min-h-0 flex-1 overflow-hidden p-5">
              <AssetPreview />
            </div>
          )}

          {overlay.kind === 'settings' && (
            <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              <InteractionSettings />

              {w.health ? (
                <div className="flex flex-col gap-3 border-t border-kumo-hairline pt-4">
                  <div className="flex items-center gap-3 rounded-lg border border-kumo-line bg-kumo-recessed/50 p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-kumo-success-tint text-kumo-success">
                      <ShieldCheck size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="block text-xs font-semibold text-kumo-strong">桌面连接正常</strong>
                      <span className="block text-[11px] text-kumo-subtle">
                        真实 IPC 已接通 · {w.health.sandbox ? '渲染进程已沙箱隔离' : '沙箱状态异常'}
                      </span>
                    </div>
                    <CircleCheck size={18} className="shrink-0 text-kumo-success" />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div><dt className="text-kumo-subtle">运行环境</dt><dd className="font-medium text-kumo-default">{w.health.platform} · {w.health.arch}</dd></div>
                    <div><dt className="text-kumo-subtle">Electron</dt><dd className="font-medium tabular-nums text-kumo-default">{w.health.electron}</dd></div>
                    <div><dt className="text-kumo-subtle">Chromium / Node</dt><dd className="font-medium tabular-nums text-kumo-default">{w.health.chromium} / {w.health.node}</dd></div>
                    <div><dt className="text-kumo-subtle">工作空间设置</dt><dd className="font-medium text-kumo-default">{w.saveState === 'saved' ? '已保存' : w.saveState === 'temporary' ? '临时浏览，不写入' : w.saveState === 'failed' ? '保存失败' : '保存中'}</dd></div>
                    {w.libraryPath && (
                      <div className="col-span-2">
                        <dt className="text-kumo-subtle">本地素材库</dt>
                        <dd className="font-medium text-kumo-default" title={w.libraryPath}>
                          {w.content.assets.filter(a => !a.trashedAt).length} 项素材 · {w.content.folders.length} 个文件夹
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              ) : (
                <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-kumo-strong">网页预览</h3>
                    <Badge variant="outline">未连接桌面能力</Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-kumo-subtle">
                    此页面复用桌面界面，仅运行演示内容。设置和编辑只在当前页面内存中，刷新后重置；不会读写桌面工作空间。
                  </p>
                </div>
              )}

              {w.persistentLibrary && (
                <>
                  <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
                    <h3 className="text-xs font-semibold text-kumo-strong">素材库备份与恢复</h3>
                    <p className="text-xs leading-relaxed text-kumo-subtle">
                      备份会生成一致时点的 SQLite 快照、全部托管原件与 SHA-256 校验清单。恢复前会逐文件核对摘要，并在切换前自动保留当前库副本。
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => void w.backupLibrary()}>创建备份</Button>
                      <Button size="sm" variant="outline" onClick={() => void w.restoreLibrary()}>从备份恢复</Button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
                    <h3 className="text-xs font-semibold text-kumo-strong">Eagle 迁库</h3>
                    <p className="text-xs leading-relaxed text-kumo-subtle">
                      只读扫描 Eagle `.library` 目录，保留嵌套文件夹与标签结构并按 SHA-256 自动去重；绝不改动或移动原 Eagle 目录。
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={migratingEagle}
                        disabled={migratingEagle}
                        onClick={() => {
                          setMigratingEagle(true)
                          void w.importEagleLibrary().finally(() => setMigratingEagle(false))
                        }}
                      >
                        选择 Eagle 素材库并迁移…
                      </Button>
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
                <h3 className="text-xs font-semibold text-kumo-strong">导航显示</h3>
                <Switch
                  size="sm"
                  label="单独显示智能文件夹分组"
                  checked={w.separateSmartFolders}
                  onClick={() => w.setSeparateSmartFolders(value => !value)}
                />
                <p className="text-xs text-kumo-subtle">默认与文件夹合并显示。此显示偏好仅本次运行生效。</p>
              </div>

                <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-kumo-strong">当前阶段</h3>
                    <Badge variant="secondary">
                      {w.persistentLibrary ? '阶段 5A · 大库性能优化与高级筛选' : '阶段 1 · 桌面骨架'}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-kumo-subtle">
                    {w.persistentLibrary
                      ? '已支持虚拟滚动网格/列表、异步可取消导入队列、多维高级筛选，以及 SQLite 素材库、Excalidraw 白板与 Eagle 无损迁库；原路径文件不被修改。'
                      : w.health
                        ? '临时浏览模式，未写入本地设置。'
                        : '可体验三模块、分栏、Excalidraw 白板与 Kumo UI 设计系统。真实桌面导入、外拖、Eagle 迁库与备份请在 Mac 应用中验证。'}
                  </p>
                </div>

                <div className="flex flex-col gap-1 border-t border-kumo-hairline pt-4 text-xs leading-relaxed text-kumo-subtle">
                  <h3 className="text-xs font-semibold text-kumo-strong">能力边界</h3>
                  <p>网页收藏、安装包打包签名公证与 AI 搜索属于后续阶段，尚未接入。</p>
                  <p>界面层采用 Cloudflare Kumo UI + Tailwind CSS v4 语义设计系统，自动支持浅色与深色模式。</p>
                </div>
            </div>
          )}

          {overlay.kind === 'design' && <DesignSystem />}
        </div>
      </Dialog>
    </Dialog.Root>
  )
}

function SearchPanel({ pane, scope }: { pane: PaneId; scope: PaneContext }) {
  const w = useWorkbench()
  const [query, setQuery] = useState(scope.query)
  const [limit, setLimit] = useState(100)
  const results = useMemo(() => visibleAssets(w.content, { ...scope, query }), [w.content, scope, query])
  const visible = results.slice(0, limit)

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <InputGroup size="sm" className="w-full">
        <InputGroup.Addon>
          <Search size={15} />
        </InputGroup.Addon>
        <InputGroup.Input
          autoFocus
          aria-label="搜索浮窗关键词"
          placeholder="名称、标签、文件夹…"
          value={query}
          onChange={event => { setQuery(event.target.value); setLimit(100) }}
        />
      </InputGroup>
      <div className="text-[11px] text-kumo-subtle">
        范围：{scope.module === 'inbox' ? '待整理' : scope.module === 'workbench' ? '当前画板引用' : '素材库'} · {pane === 'left' ? '左' : '右'}窗格 · {results.length} 项
      </div>
      <div className="grid max-h-[330px] gap-1 overflow-y-auto">
        {visible.map(asset => (
          <Button
            key={asset.id}
            variant="ghost"
            className="search-result h-auto justify-start gap-3 p-2 text-left"
            onClick={() => {
              w.setWorkspace(v =>
                updateContext(navigate(v, pane, scope.module, scope.resourceId), pane, {
                  query,
                  view: scope.module === 'workbench' ? 'grid' : scope.view,
                  selected: scope.selected.filter(id => results.some(result => result.id === id)),
                }),
              )
              w.openOverlay({
                kind: 'preview',
                pane,
                ids: results.map(a => a.id),
                index: results.findIndex(a => a.id === asset.id),
              })
            }}
          >
            <img src={asset.thumbnail} alt="" loading="lazy" decoding="async" className="size-11 shrink-0 rounded object-cover" />
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-xs font-medium text-kumo-strong">{asset.name}</strong>
              <small className="block truncate text-[11px] text-kumo-subtle">{asset.tags.join(' · ')}</small>
            </span>
            <ArrowRight size={14} className="shrink-0 text-kumo-subtle" />
          </Button>
        ))}
        {results.length > limit && (
          <Button variant="ghost" size="xs" className="mt-1" onClick={() => setLimit(n => n + 100)}>
            加载更多（还有 {results.length - limit} 项）
          </Button>
        )}
        {!results.length && <p className="py-6 text-center text-xs text-kumo-subtle">没有匹配项，试试其他关键词。</p>}
      </div>
    </div>
  )
}

function InsertPanel({ pane, boardId }: { pane: PaneId; boardId: string }) {
  const w = useWorkbench()
  const [selected, setSelected] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(120)

  const candidates = useMemo(() => {
    const q = query.trim().normalize('NFC').toLocaleLowerCase()
    return w.content.assets.filter(a => {
      if (a.trashedAt !== null) return false
      if (!q) return true
      return a.name.normalize('NFC').toLocaleLowerCase().includes(q) || a.tags.some(t => t.normalize('NFC').toLocaleLowerCase().includes(q))
    })
  }, [w.content.assets, query])
  const visible = candidates.slice(0, limit)

  function note(type: 'note' | 'text') {
    w.navigatePane(pane, 'workbench', boardId)
    w.closeOverlay()
    requestAnimationFrame(() => w.createNote(pane, type))
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => note('note')}><StickyNote size={15} className="mr-1.5" />便签</Button>
        <Button variant="outline" size="sm" onClick={() => note('text')}><Type size={15} className="mr-1.5" />文字</Button>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-kumo-subtle">
        <span>从素材库添加（{candidates.length}）</span>
        <ImagePlus size={14} />
      </div>
      <InputGroup size="sm" className="w-full">
        <InputGroup.Addon>
          <Search size={14} />
        </InputGroup.Addon>
        <InputGroup.Input
          aria-label="筛选可插入素材"
          placeholder="筛选名称或标签…"
          value={query}
          onChange={event => { setQuery(event.target.value); setLimit(120) }}
        />
      </InputGroup>
      <div className="grid max-h-[260px] grid-cols-3 gap-2 overflow-y-auto">
        {visible.map(asset => {
          const isSelected = selected.includes(asset.id)
          return (
            <button
              key={asset.id}
              type="button"
              className={cn(
                'relative h-[96px] overflow-hidden rounded-md border border-kumo-line bg-kumo-recessed focus-visible:outline-2 focus-visible:outline-kumo-focus',
                isSelected && 'ring-2 ring-kumo-brand',
              )}
              aria-label={`插入选择 ${asset.name}`}
              aria-pressed={isSelected}
              onClick={() => setSelected(ids => ids.includes(asset.id) ? ids.filter(id => id !== asset.id) : [...ids, asset.id])}
            >
              <img src={asset.thumbnail} alt={asset.name} loading="lazy" decoding="async" className="size-full object-cover" />
              {isSelected && (
                <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded bg-kumo-brand text-kumo-inverse shadow-xs">
                  <Check size={13} strokeWidth={2.5} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      {candidates.length > limit && (
        <Button variant="ghost" size="xs" onClick={() => setLimit(n => n + 120)}>
          加载更多（还有 {candidates.length - limit} 项）
        </Button>
      )}
      <div className="flex items-center justify-between border-t border-kumo-hairline pt-3 text-xs text-kumo-subtle">
        <span>{selected.length ? `已选 ${selected.length} 项` : '添加的是引用，原素材保留'}</span>
        <Button
          variant="primary"
          size="sm"
          disabled={!selected.length}
          onClick={() => { w.addToBoard(pane, boardId, selected); setSelected([]) }}
        >
          <CheckCheck size={14} className="mr-1" />加入画板
        </Button>
      </div>
    </div>
  )
}

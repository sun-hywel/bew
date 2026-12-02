/**
 * [INPUT]: useWorkbench 主题切换、design-system/catalog、foundations、examples、documentation 与 @cloudflare/kumo。
 * [OUTPUT]: DesignSystem 应用内设计系统浏览器。
 * [POS]: Overlays 中的设计系统展示容器；展示项目真实使用的 @cloudflare/kumo 组件与语义 token。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, Box, ChevronRight, Layers2, Moon, Search, Sun, X } from 'lucide-react'
import { Badge, Button, Dialog, InputGroup } from '@cloudflare/kumo'
import { useWorkbench } from '../hooks/useWorkbench'
import { cn } from '../lib/utils'
import { EmptyState, IconButton } from './controls'
import { componentDocs, docEntries, foundationDocs, matchesDoc, patternDocs, type DocId } from './design-system/catalog'
import { FoundationPage, ThemePalette } from './design-system/foundations'
import { ComponentExample, PatternExample } from './design-system/examples'
import { ComponentPage, PatternPage } from './design-system/documentation'

const groups = [
  { label: '基础规范', items: foundationDocs },
  { label: '基础组件', items: componentDocs },
  { label: '组合模式', items: patternDocs },
] as const

export function DesignSystem() {
  const w = useWorkbench()
  const [page, setPage] = useState<DocId>('overview')
  const [query, setQuery] = useState('')
  const scroller = useRef<HTMLDivElement>(null)

  const overview = page === 'overview'
  const current = docEntries.find(item => item.id === page)
  const isComponent = componentDocs.find(item => item.id === page)
  const isPattern = patternDocs.find(item => item.id === page)

  function navigate(next: DocId) {
    setPage(next)
    scroller.current?.scrollTo({ top: 0 })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-kumo-canvas text-kumo-default" data-testid="design-system-browser">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-kumo-line bg-kumo-base px-4">
        <div className="flex items-center gap-2 text-xs">
          <span className="grid size-7 place-items-center rounded-md border border-kumo-line bg-kumo-elevated text-kumo-strong">
            <Layers2 size={15} />
          </span>
          <strong className="font-semibold text-kumo-strong">素材工作台</strong>
          <span className="text-kumo-inactive">/</span>
          <span className="text-kumo-subtle">设计系统</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">Kumo UI</Badge>
          <IconButton
            label={w.workspace.theme === 'light' ? '设计系统切换深色' : '设计系统切换浅色'}
            icon={w.workspace.theme === 'light' ? Moon : Sun}
            onClick={() => w.setWorkspace(v => ({ ...v, theme: v.theme === 'light' ? 'dark' : 'light' }))}
          />
          <Dialog.Close
            render={
              <Button variant="ghost" size="sm" shape="square" aria-label="关闭窗口">
                <X size={16} />
              </Button>
            }
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-[220px] shrink-0 flex-col border-r border-kumo-line bg-kumo-elevated p-3 sm:flex" aria-label="设计系统目录">
          <div className="mb-3">
            <InputGroup size="sm" className="w-full">
              <InputGroup.Addon>
                <Search size={13} />
              </InputGroup.Addon>
              <InputGroup.Input
                aria-label="搜索设计系统"
                placeholder="搜索组件或规范…"
                value={query}
                onChange={event => setQuery(event.target.value)}
              />
              {query && (
                <InputGroup.Button
                  variant="ghost"
                  size="xs"
                  tooltip="清除设计系统搜索"
                  aria-label="清除设计系统搜索"
                  onClick={() => setQuery('')}
                >
                  <X size={13} />
                </InputGroup.Button>
              )}
            </InputGroup>
          </div>

          <nav className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1 py-0.5">
            <Button
              variant={overview ? 'secondary' : 'ghost'}
              size="sm"
              className="w-full justify-start gap-2 px-2 text-xs"
              aria-current={overview ? 'page' : undefined}
              onClick={() => navigate('overview')}
            >
              <Box size={14} />
              <span className="flex-1 text-left">组件总览</span>
              <span className="text-[11px] tabular-nums text-kumo-subtle">{componentDocs.length}</span>
            </Button>

            {groups.map(group => {
              const items = group.items.filter(entry => matchesDoc(entry, query))
              if (!items.length) return null
              return (
                <div key={group.label} className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-medium text-kumo-subtle">{group.label}</div>
                  {items.map(entry => (
                    <Button
                      key={entry.id}
                      variant={page === entry.id ? 'secondary' : 'ghost'}
                      size="sm"
                      className="w-full justify-start gap-1.5 px-2 text-xs font-normal"
                      aria-current={page === entry.id ? 'page' : undefined}
                      onClick={() => navigate(entry.id)}
                    >
                      <span className="truncate font-medium text-kumo-default">{entry.name}</span>
                      <span className="truncate text-[11px] text-kumo-subtle">{entry.label}</span>
                    </Button>
                  ))}
                </div>
              )
            })}

            {query && !docEntries.some(entry => matchesDoc(entry, query)) && (
              <p className="px-2 py-2 text-xs text-kumo-subtle">没有匹配项</p>
            )}
          </nav>

          <div className="mt-2 border-t border-kumo-hairline pt-2 text-[11px] text-kumo-subtle">
            <div className="flex items-center gap-1.5 font-medium text-kumo-default">
              <span className="size-1.5 rounded-full bg-kumo-brand" />
              与工作台共用组件
            </div>
            <span className="block text-[10px]">@cloudflare/kumo · Tailwind v4</span>
          </div>
        </aside>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-8" ref={scroller} data-testid="design-system-content">
          <div className="mx-auto flex max-w-4xl flex-col gap-6">
            <div className="flex items-center gap-1.5 text-xs text-kumo-subtle">
              <BookOpen size={13} />
              <span>设计系统</span>
              <ChevronRight size={12} />
              <span>
                {overview
                  ? '组件总览'
                  : foundationDocs.some(item => item.id === page)
                    ? '基础规范'
                    : isPattern
                      ? '组合模式'
                      : '基础组件'}
              </span>
            </div>

            <header className="flex flex-col gap-2 border-b border-kumo-hairline pb-5">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-2xl font-semibold tracking-tight text-kumo-strong">{overview ? '组件总览' : current?.name}</h2>
                <span className="text-sm text-kumo-subtle">{overview ? 'Kumo Component Library' : current?.label}</span>
              </div>
              <p className="text-xs leading-relaxed text-kumo-subtle">
                {overview ? '采用 Cloudflare Kumo UI + Tailwind CSS v4，界面始终使用同一套语义设计语言。' : current?.description}
              </p>
              {overview ? (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-kumo-subtle">
                  <Badge variant="secondary">{componentDocs.length} 个基础组件</Badge>
                  <span>{foundationDocs.length} 项基础规范</span>
                  <span>{patternDocs.length} 个组合模式</span>
                </div>
              ) : (
                <code className="w-fit rounded bg-kumo-recessed px-2 py-0.5 text-[11px] text-kumo-subtle">
                  {isComponent?.source ?? (isPattern ? 'components/ · Kumo 组合' : '@cloudflare/kumo/styles/tailwind')}
                </code>
              )}
            </header>

            {overview ? (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {foundationDocs.filter(entry => matchesDoc(entry, query)).map(entry => (
                    <Button
                      key={entry.id}
                      variant="outline"
                      className="h-auto justify-between p-3 text-left"
                      onClick={() => navigate(entry.id)}
                    >
                      <div className="min-w-0">
                        <strong className="block text-xs font-semibold text-kumo-strong">{entry.label}</strong>
                        <span className="block text-[11px] text-kumo-subtle">{entry.name}</span>
                      </div>
                      <ArrowRight size={14} className="shrink-0 text-kumo-subtle" />
                    </Button>
                  ))}
                </div>

                {componentDocs.some(entry => matchesDoc(entry, query)) && (
                  <section className="flex flex-col gap-3">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-sm font-semibold text-kumo-strong">基础组件</h3>
                      <span className="text-xs text-kumo-subtle">真实 Kumo 组件 · 可直接操作</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {componentDocs.filter(entry => matchesDoc(entry, query)).map(entry => (
                        <article key={entry.id} className="flex flex-col overflow-hidden rounded-xl border border-kumo-line bg-kumo-base">
                          <Button
                            variant="ghost"
                            className="h-auto justify-between rounded-none border-b border-kumo-hairline px-4 py-2.5 text-left"
                            aria-label={`查看 ${entry.name} 文档`}
                            onClick={() => navigate(entry.id)}
                          >
                            <span className="text-xs font-semibold text-kumo-strong">
                              {entry.name} <small className="ml-1 font-normal text-kumo-subtle">{entry.label}</small>
                            </span>
                            <ArrowRight size={14} className="text-kumo-subtle" />
                          </Button>
                          <div className="flex min-h-[112px] items-center justify-center p-4">
                            <ComponentExample id={entry.id} />
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {patternDocs.some(entry => matchesDoc(entry, query)) && (
                  <section className="flex flex-col gap-3">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-sm font-semibold text-kumo-strong">组合模式</h3>
                      <span className="text-xs text-kumo-subtle">用于素材工作台的真实场景</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {patternDocs.filter(entry => matchesDoc(entry, query)).map(entry => (
                        <article key={entry.id} className="flex flex-col overflow-hidden rounded-xl border border-kumo-line bg-kumo-base">
                          <Button
                            variant="ghost"
                            className="h-auto justify-between rounded-none border-b border-kumo-hairline px-4 py-2.5 text-left"
                            aria-label={`查看 ${entry.name} 文档`}
                            onClick={() => navigate(entry.id)}
                          >
                            <span className="text-xs font-semibold text-kumo-strong">
                              {entry.name} <small className="ml-1 font-normal text-kumo-subtle">{entry.label}</small>
                            </span>
                            <ArrowRight size={14} className="text-kumo-subtle" />
                          </Button>
                          <div className="flex min-h-[112px] items-center justify-center p-4">
                            <PatternExample id={entry.id} />
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {query && !docEntries.some(entry => matchesDoc(entry, query)) && (
                  <EmptyState
                    icon={Search}
                    title="没有匹配的组件"
                    action={<Button variant="outline" size="sm" onClick={() => setQuery('')}>清除搜索</Button>}
                  >
                    可以搜索英文名称或中文用途。
                  </EmptyState>
                )}

                {!query && (
                  <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-kumo-strong">一套语义，两种主题</h3>
                      <Button variant="ghost" size="xs" onClick={() => navigate('colors')}>
                        查看全部颜色<ArrowRight size={13} className="ml-1" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <ThemePalette theme="light" compact />
                      <ThemePalette theme="dark" compact />
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div>
                {isComponent ? (
                  <ComponentPage id={isComponent.id} />
                ) : isPattern ? (
                  <PatternPage id={isPattern.id} />
                ) : (
                  <FoundationPage id={page as 'colors' | 'typography' | 'spacing' | 'accessibility'} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

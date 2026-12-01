/**
 * [INPUT]: @cloudflare/kumo 基础组件、controls 与 navigation。
 * [OUTPUT]: ComponentExample 与 PatternExample，在总览卡片与文档页中渲染可操作的 Kumo 示例。
 * [POS]: 设计系统示例画廊；所有示例复用与主工作区相同的 Kumo 组件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { Archive, Columns2, Grid2X2, Inbox, Layers2, List, Minus, MousePointer2, Plus, Search, StickyNote, Trash2, X } from 'lucide-react'
import { Badge, Button, Dialog, DropdownMenu, Input, InputArea, InputGroup, Tabs } from '@cloudflare/kumo'
import { EmptyState, IconButton } from '../controls'
import { NavSection, NavigationItem } from '../navigation'
import type { ComponentId, patternDocs } from './catalog'

export type PatternId = typeof patternDocs[number]['id']

export function ComponentExample({ id, interactive = false }: { id: ComponentId; interactive?: boolean }) {
  const [tab, setTab] = useState('grid')
  const [text, setText] = useState('')
  const [note, setNote] = useState('把参考放在一起，让想法慢慢成形。')
  const [menuStatus, setMenuStatus] = useState('未选择')
  const [dialogOpen, setDialogOpen] = useState(false)

  switch (id) {
    case 'button':
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm">主要行动</Button>
          <Button variant="outline" size="sm">次级行动</Button>
          <Button variant="ghost" size="sm">轻量</Button>
          {interactive && <Button variant="destructive" size="sm">删除</Button>}
        </div>
      )
    case 'input':
      return (
        <div className="w-full max-w-xs space-y-1.5">
          <label htmlFor={`ds-input-${interactive}`} className="text-xs font-medium text-kumo-subtle">素材名称</label>
          <Input
            id={`ds-input-${interactive}`}
            size="sm"
            placeholder="例如：林间的路"
            value={text}
            onChange={event => setText(event.target.value)}
          />
        </div>
      )
    case 'textarea':
      return (
        <div className="w-full max-w-xs space-y-1.5">
          <label htmlFor={`ds-area-${interactive}`} className="text-xs font-medium text-kumo-subtle">便签草稿</label>
          <InputArea
            id={`ds-area-${interactive}`}
            rows={2}
            value={note}
            onChange={event => setNote(event.target.value)}
          />
        </div>
      )
    case 'badge':
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="primary">主要</Badge>
          <Badge variant="secondary">参考</Badge>
          <Badge variant="outline">未知权利</Badge>
          <Badge variant="success">已保存</Badge>
        </div>
      )
    case 'tabs':
      return (
        <div className="flex flex-col items-start gap-2">
          <Tabs
            variant="segmented"
            size="sm"
            value={tab}
            onValueChange={setTab}
            tabs={[
              { value: 'grid', label: <span className="inline-flex items-center gap-1"><Grid2X2 size={13} />网格</span> },
              { value: 'list', label: <span className="inline-flex items-center gap-1"><List size={13} />列表</span> },
            ]}
          />
          {interactive && (
            <div className="text-xs text-kumo-subtle">当前视图：{tab === 'grid' ? '网格视图' : '列表视图'}</div>
          )}
        </div>
      )
    case 'dropdown-menu':
      return (
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenu.Trigger render={<Button variant="outline" size="sm">菜单示例</Button>} />
            <DropdownMenu.Content>
              <DropdownMenu.Group>
                <DropdownMenu.Label>操作</DropdownMenu.Label>
                <DropdownMenu.Item onClick={() => setMenuStatus('参考')}>标记为参考</DropdownMenu.Item>
                <DropdownMenu.Item onClick={() => setMenuStatus('可用')}>标记为可用</DropdownMenu.Item>
                <DropdownMenu.Separator />
                <DropdownMenu.Item disabled>未接入操作</DropdownMenu.Item>
              </DropdownMenu.Group>
            </DropdownMenu.Content>
          </DropdownMenu>
          {interactive && <span className="text-xs text-kumo-subtle">结果：{menuStatus}</span>}
        </div>
      )
    case 'dialog':
      return (
        <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
          <Dialog.Trigger render={<Button variant="outline" size="sm">打开对话框</Button>} />
          <Dialog className="p-6" size="sm">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Dialog.Title className="text-base font-semibold text-kumo-strong">演示对话框</Dialog.Title>
                <Dialog.Description className="text-xs text-kumo-subtle">
                  关闭后焦点自动返回到发起按钮。
                </Dialog.Description>
              </div>
              <Input autoFocus size="sm" aria-label="演示输入" placeholder="输入测试内容…" />
              <div className="flex justify-end gap-2">
                <Dialog.Close render={<Button variant="ghost" size="sm">关闭</Button>} />
              </div>
            </div>
          </Dialog>
        </Dialog.Root>
      )
    case 'tooltip':
      return (
        <div className="flex items-center gap-2">
          <IconButton label="搜索素材" icon={Search} />
          <IconButton label="打开双栏" icon={Columns2} />
        </div>
      )
  }
}

export function PatternExample({ id }: { id: PatternId }) {
  const [query, setQuery] = useState('')
  const [view, setView] = useState('grid')
  const [activeNav, setActiveNav] = useState('all')

  switch (id) {
    case 'collection-toolbar':
      return (
        <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-kumo-line bg-kumo-base px-3 py-2">
          <div className="flex items-center gap-2">
            <Archive size={14} className="text-kumo-subtle" />
            <span className="text-xs font-medium text-kumo-strong">全部素材</span>
          </div>
          <Tabs
            size="sm"
            variant="segmented"
            value={view}
            onValueChange={setView}
            tabs={[
              { value: 'grid', label: '网格' },
              { value: 'list', label: '列表' },
            ]}
          />
        </div>
      )
    case 'split-view':
      return (
        <div className="grid w-full grid-cols-2 gap-2 rounded-lg border border-kumo-line bg-kumo-recessed p-2">
          <div className="rounded border border-kumo-line bg-kumo-base p-2 text-center text-[11px] text-kumo-default">左侧窗格</div>
          <div className="rounded border border-dashed border-kumo-brand bg-kumo-info-tint/60 p-2 text-center text-[11px] font-medium text-kumo-brand">右侧分屏预览</div>
        </div>
      )
    case 'sidebar-navigation':
      return (
        <div className="w-full max-w-[200px] rounded-lg border border-kumo-line bg-kumo-elevated p-2">
          <NavSection id="ds-demo" label="演示分组">
            <NavigationItem label="全部" icon={Archive} current={activeNav === 'all'} count={12} onClick={() => setActiveNav('all')} />
            <NavigationItem label="待整理" icon={Inbox} current={activeNav === 'inbox'} count={3} onClick={() => setActiveNav('inbox')} />
          </NavSection>
        </div>
      )
    case 'toolbar':
      return (
        <div className="inline-flex items-center gap-1 rounded-lg border border-kumo-line bg-kumo-base p-1 shadow-xs">
          <IconButton label="选择工具" icon={MousePointer2} size="xs" active />
          <IconButton label="便签" icon={StickyNote} size="xs" />
          <span className="mx-1 h-4 w-px bg-kumo-line" />
          <IconButton label="缩小" icon={Minus} size="xs" />
          <span className="px-1 text-[11px] tabular-nums text-kumo-subtle">100%</span>
          <IconButton label="放大" icon={Plus} size="xs" />
        </div>
      )
    case 'search-field':
      return (
        <InputGroup size="sm" className="w-full max-w-xs">
          <InputGroup.Addon>
            <Search size={14} />
          </InputGroup.Addon>
          <InputGroup.Input
            aria-label="示例搜索"
            placeholder="搜索素材…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query && (
            <InputGroup.Button variant="ghost" size="xs" tooltip="清除" aria-label="清除" onClick={() => setQuery('')}>
              <X size={13} />
            </InputGroup.Button>
          )}
        </InputGroup>
      )
    case 'empty-state':
      return (
        <div className="w-full rounded-lg border border-kumo-line bg-kumo-base">
          <EmptyState icon={Layers2} title="还没有画板" action={<Button size="xs" variant="primary"><Plus size={12} className="mr-1" />新建</Button>}>
            拖入图片参考，随时记录想法。
          </EmptyState>
        </div>
      )
  }
}

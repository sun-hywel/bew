/**
 * [INPUT]: ui/ 基础组件、controls/navigation/PaneToolbarFrame/SplitDropPreview 组合与 Lucide 图标。
 * [OUTPUT]: ComponentExample / PatternExample 的真实交互样例。
 * [POS]: 设计系统示例沙盒；只维护本地演示状态，不写素材或板。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from 'react'
import { Check, CheckCheck, ChevronDown, Folder, Grid2X2, Inbox, Hand, List, LoaderCircle, Minus, MousePointer2, Plus, Search, X } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Badge } from '../ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../ui/dialog'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator } from '../ui/dropdown-menu'
import { EmptyState, IconButton } from '../controls'
import { PaneToolbarFrame } from '../PaneToolbar'
import { SplitDropPreview } from '../SplitDropPreview'
import { NavSection, NavigationItem } from '../navigation'
import type { ComponentId } from './catalog'

export function ButtonExample({ detail = false }: { detail?: boolean }) {
  const [count, setCount] = useState(0)
  return <div className="ds-example-stack"><div className="ds-example-row"><Button onClick={() => setCount(n => n + 1)}><Plus size={14} />加入画板</Button><Button variant="outline" onClick={() => setCount(0)}>重置</Button>{detail && <Button variant="secondary">辅助行动</Button>}</div><div className="ds-example-row"><Button variant="ghost">轻操作</Button><Button disabled aria-busy="true"><LoaderCircle size={14} className="spin" />加载中</Button>{detail && <Button variant="destructive">危险操作</Button>}</div><span className="ds-example-status" role="status">{count ? `演示操作已执行 ${count} 次` : '可点击体验，示例不修改素材'}</span></div>
}
export function InputExample({ detail = false }: { detail?: boolean }) {
  return <div className="ds-example-fields"><label>素材名称<Input placeholder="例如：林间的路" /></label>{detail && <label>只读<Input value="折叠的立面.jpg" readOnly /></label>}<label>错误状态<Input aria-invalid="true" aria-describedby={detail ? 'ds-error-detail' : 'ds-error-gallery'} placeholder="名称不能为空" /><small id={detail ? 'ds-error-detail' : 'ds-error-gallery'} className="field-error">请填写素材名称</small></label>{detail && <label>禁用状态<Input value="当前不可编辑" disabled readOnly /></label>}</div>
}
export function TextareaExample() {
  const [text, setText] = useState('让内容先说话。\n留白、光线，以及一点恰好的秩序。')
  return <div className="ds-example-fields"><label>便签内容<Textarea rows={3} value={text} onChange={event => setText(event.target.value)} /></label><span className="ds-example-status">{text.length} 字 · 仅此示例</span></div>
}
export function BadgeExample() {
  return <div className="ds-example-stack"><div className="ds-example-row"><Badge>已选中</Badge><Badge variant="secondary">参考</Badge><Badge variant="outline">可用</Badge></div><div className="ds-example-row"><Badge variant="outline">未知权利</Badge><Badge variant="destructive">资源缺失</Badge></div></div>
}
export function TabsExample({ line = false }: { line?: boolean }) {
  return <Tabs defaultValue="grid" className="ds-tab-example"><TabsList variant={line ? 'line' : 'default'}><TabsTrigger value="grid"><Grid2X2 size={14} />网格</TabsTrigger><TabsTrigger value="list"><List size={14} />列表</TabsTrigger></TabsList><TabsContent value="grid"><div className="ds-mini-grid" aria-label="网格示例">{[1, 2, 3].map(n => <span key={n}>{String(n).padStart(2, '0')}</span>)}</div></TabsContent><TabsContent value="list"><div className="ds-mini-list">{['折叠的立面', '林间的路', '纸上空间'].map((name, index) => <span key={name}><span>{name}</span><small>0{index + 1}</small></span>)}</div></TabsContent></Tabs>
}
export function MenuExample() {
  const [result, setResult] = useState('菜单支持方向键与 Escape')
  return <div className="ds-example-stack"><DropdownMenu><DropdownMenuTrigger render={<Button variant="outline">菜单示例<ChevronDown size={14} /></Button>} /><DropdownMenuContent><DropdownMenuLabel>示例操作</DropdownMenuLabel><DropdownMenuItem onClick={() => setResult('已选择：可用操作')}>可用操作<Check size={14} /></DropdownMenuItem><DropdownMenuItem disabled>未接入操作</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onClick={() => setResult('已选择：查看属性')}>查看属性</DropdownMenuItem></DropdownMenuContent></DropdownMenu><span className="ds-example-status" role="status">{result}</span></div>
}
export function DialogExample() {
  return <Dialog><DialogTrigger render={<Button variant="outline">打开对话框</Button>} /><DialogContent className="ds-demo-dialog" overlayClassName="ds-demo-backdrop"><DialogHeader><DialogTitle>演示对话框</DialogTitle><DialogDescription>焦点保持在当前对话框内，关闭后回到发起按钮。</DialogDescription></DialogHeader><label className="ds-example-label">画板名称<Input placeholder="给这个想法起个名字" /></label><DialogFooter><DialogClose render={<Button variant="outline" />}>取消</DialogClose><DialogClose render={<Button />}>完成演示</DialogClose></DialogFooter></DialogContent></Dialog>
}
export function TooltipExample() {
  return <div className="ds-example-stack"><div className="ds-example-row"><IconButton label="搜索素材示例" icon={Search} /><IconButton label="加入画板示例" icon={Plus} /><IconButton label="完成整理示例" icon={CheckCheck} /></div><span className="ds-example-status">悬停或使用 Tab 聚焦图标</span></div>
}
export function ComponentExample({ id, detail = false }: { id: ComponentId; detail?: boolean }) {
  switch (id) {
    case 'button': return <ButtonExample detail={detail} />
    case 'input': return <InputExample detail={detail} />
    case 'textarea': return <TextareaExample />
    case 'badge': return <BadgeExample />
    case 'tabs': return <TabsExample />
    case 'dropdown-menu': return <MenuExample />
    case 'dialog': return <DialogExample />
    case 'tooltip': return <TooltipExample />
  }
}
export function ToolbarExample() {
  const [tool, setTool] = useState('select'), [zoom, setZoom] = useState(100)
  return <div className="ds-example-stack"><div className="ds-toolbar"><IconButton label="示例选择工具" icon={MousePointer2} active={tool === 'select'} onClick={() => setTool('select')} /><IconButton label="示例手形工具" icon={Hand} active={tool === 'hand'} onClick={() => setTool('hand')} /><span className="ds-toolbar-divider" /><IconButton label="示例缩小" icon={Minus} disabled={zoom <= 25} onClick={() => setZoom(n => Math.max(25, n - 25))} /><span className="ds-zoom-readout" aria-live="polite">{zoom}%</span><IconButton label="示例放大" icon={Plus} disabled={zoom >= 200} onClick={() => setZoom(n => Math.min(200, n + 25))} /></div><span className="ds-example-status">{tool === 'select' ? '选择工具' : '手形工具'} · 操作只影响示例</span></div>
}
export function SearchExample() {
  const [query, setQuery] = useState(''), [purpose, setPurpose] = useState('全部用途')
  return <div className="ds-example-fields"><div className="ds-search-composition"><div className="search-field"><Search size={14} /><Input aria-label="示例搜索素材" placeholder="搜索素材…" value={query} onChange={event => setQuery(event.target.value)} />{query && <IconButton label="清除示例搜索" icon={X} onClick={() => setQuery('')} />}</div><DropdownMenu><DropdownMenuTrigger render={<Button variant="outline" size="sm">{purpose}<ChevronDown size={12} /></Button>} /><DropdownMenuContent>{['全部用途', '参考', '可用', '未分类'].map(item => <DropdownMenuItem key={item} onClick={() => setPurpose(item)}>{item}{purpose === item && <Check size={12} />}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div><span className="ds-example-status" role="status">{query ? `查询：${query}` : '输入关键词体验查询'} · {purpose}</span></div>
}
export function EmptyExample() {
  const [reset, setReset] = useState(false)
  return <EmptyState icon={Search} title={reset ? '筛选已清除' : '没有匹配的素材'} action={<Button variant="outline" size="sm" onClick={() => setReset(v => !v)}>{reset ? '重新演示' : '清除筛选'}</Button>}>{reset ? '这里仅展示空状态，不读取真实素材。' : '试试其他关键词，或清除当前筛选。'}</EmptyState>
}
function NavigationExample() {
  const [selected, setSelected] = useState('全部')
  return <div className="ds-navigation-example"><NavigationItem label="全部" icon={Grid2X2} count={11} current={selected === '全部'} onClick={() => setSelected('全部')} /><NavigationItem label="待整理" icon={Inbox} count={4} current={selected === '待整理'} onClick={() => setSelected('待整理')} /><NavSection id="demo-folders" label="示例文件夹"><NavigationItem label="个人网站" icon={Folder} count={4} current={selected === '个人网站'} onClick={() => setSelected('个人网站')} /></NavSection></div>
}
function SplitViewExample() {
  const [side, setSide] = useState<'left' | 'right' | null>('right'), [blocked, setBlocked] = useState(false)
  return <div className="ds-example-stack"><div className="ds-example-row">{(['left', 'right'] as const).map(value => <Button key={value} size="xs" variant={side === value ? 'secondary' : 'ghost'} onClick={() => { setSide(value); setBlocked(false) }}>{value === 'left' ? '左侧落点' : '右侧落点'}</Button>)}<Button size="xs" variant="ghost" onClick={() => setBlocked(value => !value)}>空间不足</Button></div><div className="ds-split-scene"><span>当前视图</span><SplitDropPreview side={side} label="待整理" blocked={blocked} width={blocked ? 641 : 1000} split={false} ratio={.5} onDrop={event => event.preventDefault()} /></div><span className="ds-example-status">这里演示反馈状态；回到工作区拖动导航或视图页签体验。</span></div>
}
function CollectionToolbarExample() {
  const [view, setView] = useState('grid'), [query, setQuery] = useState(''), [search, setSearch] = useState(false)
  return <div className="ds-example-stack"><div className="ds-collection-toolbar"><PaneToolbarFrame title={<div className="pane-title"><Folder size={16} /><div className="pane-heading"><strong>个人网站</strong><span className="pane-subtitle">4 项素材</span></div></div>} views={<Tabs className="pane-view-tabs" value={view} onValueChange={value => setView(String(value))}><TabsList><TabsTrigger value="grid" aria-label="示例工具栏网格"><Grid2X2 size={14} /><span className="view-label">网格</span></TabsTrigger><TabsTrigger value="list" aria-label="示例工具栏列表"><List size={14} /><span className="view-label">列表</span></TabsTrigger></TabsList></Tabs>} actions={<IconButton label="示例工具栏搜索" icon={Search} active={search} onClick={() => setSearch(value => !value)} />} /></div>{search && <Input aria-label="示例工具栏查询" placeholder="搜索素材…" value={query} onChange={event => setQuery(event.target.value)} />}<span className="ds-example-status">{view === 'grid' ? '网格' : '列表'}视图{query ? ` · 查询：${query}` : ' · 常用操作保持一行'}</span></div>
}
export function PatternExample({ id }: { id: string }) {
  return id === 'collection-toolbar' ? <CollectionToolbarExample /> : id === 'split-view' ? <SplitViewExample /> : id === 'sidebar-navigation' ? <NavigationExample /> : id === 'toolbar' ? <ToolbarExample /> : id === 'search-field' ? <SearchExample /> : <EmptyExample />
}

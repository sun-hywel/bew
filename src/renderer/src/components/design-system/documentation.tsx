/**
 * [INPUT]: 真实目录契约、示例沙盒、ui 页签与按钮。
 * [OUTPUT]: 示例预览/代码框、属性表、组件与组合模式文档。
 * [POS]: 文档的通用阅读结构；复制失败时提供原生选中回退。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState, type ReactNode } from 'react'
import { Check, Code2, Copy, Eye, Plus, Search } from 'lucide-react'
import { Button } from '../ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs'
import { componentDocs, patternDocs, type ComponentId } from './catalog'
import { ComponentExample, PatternExample, TabsExample } from './examples'

export function ExampleFrame({ children, code, title = '交互示例' }: { children: ReactNode; code: string; title?: string }) {
  const [tab, setTab] = useState('preview'), [feedback, setFeedback] = useState('')
  const codeRef = useRef<HTMLElement>(null)
  async function copy() {
    try { await navigator.clipboard.writeText(code); setFeedback('已复制') }
    catch {
      if (codeRef.current) { const range = document.createRange(); range.selectNodeContents(codeRef.current); const selection = getSelection(); selection?.removeAllRanges(); selection?.addRange(range) }
      setFeedback('复制受限，已选中代码，可按 ⌘C')
    }
  }
  return <div className="ds-example-frame"><Tabs value={tab} onValueChange={value => { setTab(String(value)); setFeedback('') }}><div className="ds-frame-heading"><TabsList variant="line" aria-label={`${title}展示方式`}><TabsTrigger value="preview"><Eye size={13} />预览</TabsTrigger><TabsTrigger value="code"><Code2 size={13} />代码</TabsTrigger></TabsList><span>{title}</span>{tab === 'code' && <Button variant="ghost" size="xs" onClick={copy}>{feedback === '已复制' ? <Check size={12} /> : <Copy size={12} />}复制代码</Button>}</div><TabsContent value="preview" className="ds-frame-preview">{children}</TabsContent><TabsContent value="code" className="ds-frame-code"><pre tabIndex={0}><code ref={codeRef}>{code}</code></pre><span role="status">{feedback || '使用片段 · 从本项目 ui/ 导入组件'}</span></TabsContent></Tabs></div>
}
function ButtonDetails() {
  return <><h4>行动层级</h4><div className="ds-variant-grid">{(['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const).map(variant => <div key={variant}><Button variant={variant}>{variant}</Button><code>{variant}</code></div>)}</div><h4>尺寸与图标</h4><div className="ds-size-demo">{(['xs', 'sm', 'default', 'lg'] as const).map(size => <div key={size}><Button variant="outline" size={size}>{size}</Button><code>{size === 'xs' ? '24px' : size === 'sm' ? '28px' : size === 'lg' ? '36px' : '32px'}</code></div>)}<div><Button variant="outline" size="icon" aria-label="示例添加"><Plus size={16} /></Button><code>icon</code></div><div><Button variant="outline" disabled>不可用</Button><code>disabled</code></div></div></>
}
export function ComponentPage({ id }: { id: ComponentId }) {
  const doc = componentDocs.find(item => item.id === id)!
  return <><section id="ds-examples"><h3>交互示例</h3><p>可直接操作，与工作台复用同一个基础组件。</p><ExampleFrame code={doc.code}><ComponentExample id={id} detail /></ExampleFrame>{id === 'button' && <ButtonDetails />}{id === 'tabs' && <><h4>下划线变体</h4><ExampleFrame title="line 变体" code={'<TabsList variant="line">…</TabsList>'}><TabsExample line /></ExampleFrame></>}</section><section id="ds-guidelines"><h3>使用规范</h3><p>{doc.usage}</p><ul>{doc.rules.map(rule => <li key={rule}>{rule}</li>)}</ul><div className="ds-code-comparison"><div><span><Check size={13} />推荐用法</span><pre>{doc.code}</pre></div><div><span>避免用法</span><pre>{doc.avoid}</pre></div></div></section><section id="ds-api"><h3>API 参考</h3><p>列出本产品实际封装的关键接口；其余原生或 Base UI 属性沿用对应类型。</p><div className="ds-api-scroll"><table className="ds-api-table"><thead><tr><th>属性</th><th>类型</th><th>默认</th><th>用途</th></tr></thead><tbody>{doc.api.map(([prop, type, defaultValue, description]) => <tr key={prop}><td><code>{prop}</code></td><td><code>{type}</code></td><td><code>{defaultValue}</code></td><td>{description}</td></tr>)}</tbody></table></div></section></>
}
const patterns = {
  'collection-toolbar': { source: 'components/PaneToolbar.tsx / PaneToolbarFrame', code: '<PaneToolbarFrame\n  title={<ResourceHeading />}\n  views={<ResourceTabs />}\n  actions={<ResourceActions />}\n/>', usage: '每个窗格使用 56px 单行工具栏：标题与计数、视图、搜索/用途筛选/属性。单栏宽屏直接输入，窄窗把搜索收成图标并按需浮出；Escape 收起后返回触发器，组合输入期间不收起。视图只隐藏文字，保留可访问名称和拖放。未接入的真实导入保留在更多菜单说明中。', avoid: '不要重新堆叠标题、视图、搜索与数量四行；不要为压缩宽度删掉搜索名称、页签键盘语义或筛选反馈。' },
  'split-view': { source: 'components/Workspace.tsx + SplitDropPreview.tsx + hooks/useSplitDrop.ts', code: '<SplitDropPreview side="right" label="待整理"\n  blocked={false} width={1000} split={false} ratio={0.5}\n  onDrop={handleDrop} />', usage: '导航条目或视图页签拖入内容区后，在两侧吸附预览；中间松手或 Escape 取消。预览只改布局反馈，松手才提交窗格会话。已有双栏只替换目标侧，不创建第三栏。内容区不足 648px 时显示原因并保留原状。键盘用户可用打开双栏或窗格菜单。', avoid: '不要在拖动经过某侧时立即导航或清空历史；不要用窄小且无反馈的边缘区域，也不要把素材图片拖动误判为分屏。' },
  'sidebar-navigation': { source: 'components/Sidebar.tsx + navigation.tsx', code: '<NavigationItem label="全部" icon={LayoutGrid} count={11}\n  current={selected === "all"} onClick={openAll} />\n<NavSection id="folders" label="文件夹">\n  <NavigationItem label="个人网站" icon={Folder} onClick={openFolder} />\n</NavSection>', usage: '全部与待整理是独立入口。文件夹、工作台、标签使用 NavSection，分组标题只折叠，NavigationItem 才执行导航。选中项使用 aria-current，计数实时计算；条目过多时中部滚动，底部辅助入口固定。文件夹默认合并智能集合，可在设置中单独分组。', avoid: '不要把分组标题做成同时导航/折叠的主模块按钮；不要把静态分组标题画成选中行。' },
  toolbar: { source: 'components/Canvas.tsx + controls.tsx', code: '<IconButton label="选择工具" icon={MousePointer2}\n  active={tool === "select"} onClick={() => setTool("select")} />\n<IconButton label="缩小" icon={Minus} onClick={zoomOut} />', usage: '工具栏组合 IconButton 与分隔线，激活状态使用 aria-pressed。工具目标始终是当前焦点窗格；缩放不进入内容撤销历史。窄窗把工具与缩放分成两行。', avoid: '不要在业务页创建新 button 样式或给图标工具省略可访问名称。' },
  'search-field': { source: 'components/PaneToolbar.tsx / PaneSearch', code: '<div className="search-field">\n  <Search size={14} />\n  <Input aria-label="搜索当前集合" value={query} onChange={onChange} />\n  <IconButton label="清除搜索" icon={X} onClick={clear} />\n</div>', usage: '查询与用途筛选各自保留在窗格会话。输入法组合期间保留草稿，组合完成后再更新查询。改筛选需清除隐藏选择，避免误批改。', avoid: '不要把左右窗格查询存到同一个全局字符串。清除按钮必须有文字名称。' },
  'empty-state': { source: 'components/controls.tsx / EmptyState', code: '<EmptyState icon={Search} title="没有匹配的素材"\n  action={<Button variant="outline" size="sm" onClick={clear}>清除筛选</Button>}>\n  试试其他关键词，或清除当前筛选。\n</EmptyState>', usage: '空状态说明发生了什么、为什么，以及下一步。无结果提供清除筛选；空画板提供插入；待整理为空时说明素材仍在库中。', avoid: '不要把无结果、读取失败和真正的空库合并成同一条“没有数据”。' },
} as const
export function PatternPage({ id }: { id: typeof patternDocs[number]['id'] }) {
  const doc = patterns[id]
  return <><section id="ds-examples"><h3>交互示例</h3><p>由已有基础组件组合，不引入另一套控件。</p><ExampleFrame code={doc.code}><PatternExample id={id} /></ExampleFrame></section><section id="ds-guidelines"><h3>使用规范</h3><p>{doc.usage}</p><div className="ds-usage-note"><Search size={16} /><p>{doc.avoid}</p></div></section><section id="ds-api"><h3>组合来源</h3><code className="ds-source-path">{doc.source}</code><p>示例只改变本页状态；真正的窗格会话、筛选和内容历史由工作台控制器负责。</p></section></>
}

/**
 * [INPUT]: tokens.css 的实际 CSS 变量与浏览器计算样式。
 * [OUTPUT]: 颜色、排版、尺度、可访问性基础规范页面。
 * [POS]: 展示真实 token 值，不复制第二份色板或可变尺度。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, Command, Keyboard, MousePointer2 } from 'lucide-react'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'

const colorGroups = [
  { label: '表面', names: ['background', 'card', 'popover', 'navigation', 'pane', 'canvas', 'note', 'muted', 'secondary', 'accent'] },
  { label: '文字', names: ['foreground', 'card-foreground', 'popover-foreground', 'muted-foreground', 'ink-secondary', 'note-foreground'] },
  { label: '操作与边界', names: ['primary', 'primary-foreground', 'primary-hover', 'secondary-foreground', 'accent-foreground', 'border', 'input', 'ring', 'selection', 'selection-fill'] },
  { label: '语义与海拔', names: ['destructive', 'destructive-foreground', 'positive', 'grid-dot', 'overlay', 'shadow-color', 'shadow-deep'] },
]
function useTokenValues(names: readonly string[], element?: HTMLElement | null) {
  const [values, setValues] = useState<Record<string, string>>({})
  const key = names.join(',')
  useEffect(() => {
    const style = getComputedStyle(element ?? document.documentElement)
    setValues(Object.fromEntries(key.split(',').map(name => [name, style.getPropertyValue(`--${name}`).trim()])))
  }, [key, element])
  return values
}
export function ThemePalette({ theme, compact = false }: { theme: 'light' | 'dark'; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  useEffect(() => setElement(ref.current), [])
  const names = compact ? ['background', 'card', 'muted', 'primary', 'border', 'selection'] : colorGroups.flatMap(group => group.names)
  const values = useTokenValues(names, element)
  return <div ref={ref} data-theme={theme} className={`ds-palette ${compact ? 'is-compact' : ''}`}><div className="ds-palette-heading"><strong>{theme === 'light' ? '浅色 · 中性白' : '深色 · 近黑'}</strong><Badge variant="outline">{theme}</Badge></div>{(compact ? [{ label: '', names }] : colorGroups).map(group => <div className="ds-color-group" key={group.label}>{group.label && <h4>{group.label}</h4>}<div className="ds-color-grid">{group.names.map(name => <div className="ds-color-token" key={name}><i style={{ background: `var(--${name})` }} /><div><code>--{name}</code><span>{values[name] || 'CSS variable'}</span></div></div>)}</div></div>)}</div>
}
function ColorsPage() {
  return <><section id="ds-examples"><h3>浅色与深色</h3><p>同一语义，两种主题。色值直接读取当前 CSS 变量。</p><div className="ds-palette-pair"><ThemePalette theme="light" /><ThemePalette theme="dark" /></div></section><section id="ds-guidelines"><h3>使用规范</h3><div className="ds-guideline-grid"><div><h4>表面</h4><p>工作区用 pane，卡片用 card，菜单用 popover。白板用 canvas；通过边框和留白区分层级。</p></div><div><h4>文字</h4><p>主体用 foreground；描述用 muted-foreground；次级信息用 ink-secondary。不要用透明度替代文字层级。</p></div><div><h4>状态</h4><p>焦点与选择使用 ring / selection；成功用 positive；异常用 destructive，同时提供可读文本。</p></div><div><h4>唯一来源</h4><p>新增颜色只进入 tokens.css。业务页与组件都引用语义变量，不写十六进制颜色。</p></div></div></section></>
}
function TypographyPage() {
  const samples = [['text-title', '页面标题', '把喜欢的放在一起。'], ['text-heading', '章节标题', '收集一点安静的秩序。'], ['text-section', '对话框与分组', '个人网站 · 视觉探索'], ['text-label', '资源标题', '林间的路'], ['text-body', '界面正文', '图片是色彩主角，工具保持安静。'], ['text-small', '辅助信息', '1100 × 732 · JPEG · 未知权利'], ['text-micro', '状态与计数', '工作空间已保存 · 11 项素材']] as const
  const values = useTokenValues(samples.map(([name]) => name))
  return <><section id="ds-examples"><h3>字体层级</h3><p>使用 macOS 系统字体与中文系统字体，离线可用，不下载第三方字体。</p><div className="ds-type-scale">{samples.map(([name, label, text]) => <div key={name}><div><span>{label}</span><code>--{name} · {values[name]}</code></div><p style={{ fontSize: `var(--${name})` }}>{text}</p></div>)}</div></section><section id="ds-guidelines"><h3>使用规范</h3><div className="ds-guideline-grid"><div><h4>字重</h4><p>正文 400；控件与强调 500；标题 600。悬停时不改字重，避免文字移动。</p></div><div><h4>可读性</h4><p>正文 13px、行高 1.5。11px 仅用于状态与计数；9 / 10px 仅保留在画布缩略或极小辅助标识。</p></div><div><h4>数字</h4><p className="ds-tabular">数量、缩放与尺寸使用等宽数字：25% · 100% · 1100 × 732。</p></div><div><h4>密度</h4><p>当前密度用于 Mac 桌面。字号是产品规范，不代表已验证触屏或移动端阅读。</p></div></div></section></>
}
function SpacingPage() {
  const names = ['space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'space-6', 'space-8', 'space-10', 'space-12', 'control-xs', 'control-sm', 'control-md', 'control-lg', 'radius-sm', 'radius', 'radius-media', 'radius-panel', 'duration-fast', 'duration-normal']
  const values = useTokenValues(names)
  return <><section id="ds-examples"><h3>4px 间距基准</h3><p>图标和文字间用 4 / 8px；组件内部 8 / 12px；分组 16 / 24px；区域留白 32px。</p><div className="ds-space-scale">{names.filter(n => n.startsWith('space-')).map(name => <div key={name}><code>--{name}</code><span>{values[name]}</span><i style={{ width: `var(--${name})` }} /></div>)}</div><h3>控件尺度</h3><div className="ds-size-demo">{([['xs', 'control-xs'], ['sm', 'control-sm'], ['default', 'control-md'], ['lg', 'control-lg']] as const).map(([size, token]) => <div key={size}><Button size={size} variant="outline">{size}</Button><code>{values[token]}</code></div>)}</div><h3>圆角与海拔</h3><div className="ds-radius-demo">{['radius-sm', 'radius', 'radius-media', 'radius-panel'].map(name => <div key={name}><i style={{ borderRadius: `var(--${name})` }} /><code>{name}<span>{values[name]}</span></code></div>)}</div></section><section id="ds-guidelines"><h3>使用规范</h3><ul><li>密集工具用 24 / 28px，常规按钮与输入用 32px，突出行动用 36px。</li><li>控件圆角 6px，媒体 8px，浮层 12px；低海拔用 shadow-low，菜单和模态用 shadow-panel。</li><li>颜色过渡 {values['duration-fast']}，常规运动 {values['duration-normal']}；遵守 prefers-reduced-motion。</li><li>粗指针操作最小命中区 44px，不把桌面紧凑尺寸直接当作触屏尺寸。</li></ul></section></>
}
function AccessibilityPage() {
  return <><section id="ds-examples"><h3>可以用键盘完成</h3><div className="ds-access-grid">{[{ icon: Keyboard, title: '焦点可见', text: 'Tab / Shift+Tab 遍历；ring 标记焦点。图标按钮必须有可访问名称。' }, { icon: Command, title: '编辑优先', text: '输入框保留 Cmd+Z 与中文候选。组合输入期间不触发内容快捷键。' }, { icon: MousePointer2, title: '多种输入', text: '核心信息不只依赖悬停；粗指针使用至少 44px 的命中区。' }, { icon: Check, title: '状态可读', text: '错误、选中、禁用与保存结果同时提供语义属性和文字说明。' }].map(({ icon: Icon, title, text }) => <div key={title}><Icon size={20} /><h4>{title}</h4><p>{text}</p></div>)}</div><div className="ds-keyboard-table"><div><span>菜单</span><span><kbd>↑</kbd> <kbd>↓</kbd> 漫游 · <kbd>Enter</kbd> 执行 · <kbd>Esc</kbd> 返回</span></div><div><span>页签</span><span><kbd>←</kbd> <kbd>→</kbd> 漫游并切换视图</span></div><div><span>模态</span><span><kbd>Tab</kbd> 在框内循环 · <kbd>Esc</kbd> 关闭最内层</span></div><div><span>预览</span><span><kbd>←</kbd> <kbd>→</kbd> 切图 · <kbd>Esc</kbd> 一次返回</span></div></div></section><section id="ds-guidelines"><h3>验收范围</h3><p>已有 macOS Electron 键盘、焦点与合成 composition 回归。真实系统中文输入法、屏幕阅读器及粗指针设备仍需人工验证。示例可以操作，不等于全部辅助技术已经验收。</p></section></>
}
export function FoundationPage({ id }: { id: string }) {
  return id === 'colors' ? <ColorsPage /> : id === 'typography' ? <TypographyPage /> : id === 'spacing' ? <SpacingPage /> : <AccessibilityPage />
}

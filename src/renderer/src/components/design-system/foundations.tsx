/**
 * [INPUT]: @cloudflare/kumo 全部 55 个语义色、字号覆盖 token、Badge、Button、Input 与 Tailwind v4 主题变量。
 * [OUTPUT]: ThemePalette 与 FoundationPage，完整展示 Kumo 颜色、排版、间距形态与可访问性 token（含 Tailwind 类名）。
 * [POS]: 设计系统文档的基础规范页；色值与排版/间距变量均与 CSS 真实定义保持一致。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, Command, Keyboard, MousePointer2 } from 'lucide-react'
import { Badge, Button, Input } from '@cloudflare/kumo'

interface ColorToken {
  name: string
  tw: string
}

interface ColorGroup {
  label: string
  tokens: readonly ColorToken[]
}

const colorGroups: readonly ColorGroup[] = [
  {
    label: '表面与背景',
    tokens: [
      { name: 'color-kumo-canvas', tw: 'bg-kumo-canvas' },
      { name: 'color-kumo-elevated', tw: 'bg-kumo-elevated' },
      { name: 'color-kumo-recessed', tw: 'bg-kumo-recessed' },
      { name: 'color-kumo-base', tw: 'bg-kumo-base' },
      { name: 'color-kumo-tint', tw: 'bg-kumo-tint' },
      { name: 'color-kumo-contrast', tw: 'bg-kumo-contrast' },
      { name: 'color-kumo-overlay', tw: 'bg-kumo-overlay' },
    ],
  },
  {
    label: '交互与品牌表面',
    tokens: [
      { name: 'color-kumo-control', tw: 'bg-kumo-control' },
      { name: 'color-kumo-interact', tw: 'bg-kumo-interact' },
      { name: 'color-kumo-fill', tw: 'bg-kumo-fill' },
      { name: 'color-kumo-fill-hover', tw: 'bg-kumo-fill-hover' },
      { name: 'color-kumo-brand', tw: 'bg-kumo-brand' },
      { name: 'color-kumo-brand-hover', tw: 'bg-kumo-brand-hover' },
    ],
  },
  {
    label: '边框、焦点与阴影',
    tokens: [
      { name: 'color-kumo-line', tw: 'border-kumo-line' },
      { name: 'color-kumo-hairline', tw: 'border-kumo-hairline' },
      { name: 'color-kumo-focus', tw: 'ring-kumo-focus' },
      { name: 'color-kumo-shadow-edge', tw: 'shadow-kumo-shadow-edge' },
      { name: 'color-kumo-shadow-drop', tw: 'shadow-kumo-shadow-drop' },
      { name: 'color-kumo-arrow-edge', tw: 'fill-kumo-arrow-edge' },
      { name: 'color-kumo-arrow-stroke', tw: 'fill-kumo-arrow-stroke' },
    ],
  },
  {
    label: '状态背景与横幅',
    tokens: [
      { name: 'color-kumo-info', tw: 'bg-kumo-info' },
      { name: 'color-kumo-info-tint', tw: 'bg-kumo-info-tint' },
      { name: 'color-kumo-success', tw: 'bg-kumo-success' },
      { name: 'color-kumo-success-tint', tw: 'bg-kumo-success-tint' },
      { name: 'color-kumo-warning', tw: 'bg-kumo-warning' },
      { name: 'color-kumo-warning-tint', tw: 'bg-kumo-warning-tint' },
      { name: 'color-kumo-danger', tw: 'bg-kumo-danger' },
      { name: 'color-kumo-danger-tint', tw: 'bg-kumo-danger-tint' },
      { name: 'color-kumo-banner-info', tw: 'bg-kumo-banner-info' },
      { name: 'color-kumo-banner-warning', tw: 'bg-kumo-banner-warning' },
    ],
  },
  {
    label: '文字层级',
    tokens: [
      { name: 'text-color-kumo-strong', tw: 'text-kumo-strong' },
      { name: 'text-color-kumo-default', tw: 'text-kumo-default' },
      { name: 'text-color-kumo-subtle', tw: 'text-kumo-subtle' },
      { name: 'text-color-kumo-inactive', tw: 'text-kumo-inactive' },
      { name: 'text-color-kumo-placeholder', tw: 'text-kumo-placeholder' },
      { name: 'text-color-kumo-inverse', tw: 'text-kumo-inverse' },
    ],
  },
  {
    label: '品牌与状态文字',
    tokens: [
      { name: 'text-color-kumo-brand', tw: 'text-kumo-brand' },
      { name: 'text-color-kumo-link', tw: 'text-kumo-link' },
      { name: 'text-color-kumo-info', tw: 'text-kumo-info' },
      { name: 'text-color-kumo-success', tw: 'text-kumo-success' },
      { name: 'text-color-kumo-warning', tw: 'text-kumo-warning' },
      { name: 'text-color-kumo-danger', tw: 'text-kumo-danger' },
    ],
  },
  {
    label: '徽章专用色',
    tokens: [
      { name: 'color-kumo-badge-secondary', tw: 'bg-kumo-badge-secondary' },
      { name: 'color-kumo-badge-red', tw: 'bg-kumo-badge-red' },
      { name: 'color-kumo-badge-green', tw: 'bg-kumo-badge-green' },
      { name: 'color-kumo-badge-orange', tw: 'bg-kumo-badge-orange' },
      { name: 'color-kumo-badge-purple', tw: 'bg-kumo-badge-purple' },
      { name: 'color-kumo-badge-teal', tw: 'bg-kumo-badge-teal' },
      { name: 'color-kumo-badge-blue', tw: 'bg-kumo-badge-blue' },
      { name: 'color-kumo-badge-neutral', tw: 'bg-kumo-badge-neutral' },
      { name: 'color-kumo-badge-inverted', tw: 'bg-kumo-badge-inverted' },
      { name: 'text-color-kumo-badge-orange-subtle', tw: 'text-kumo-badge-orange-subtle' },
      { name: 'text-color-kumo-badge-teal-subtle', tw: 'text-kumo-badge-teal-subtle' },
      { name: 'text-color-kumo-badge-neutral-subtle', tw: 'text-kumo-badge-neutral-subtle' },
      { name: 'text-color-kumo-badge-inverted', tw: 'text-kumo-badge-inverted' },
    ],
  },
]

const totalSemanticColors = colorGroups.reduce((sum, group) => sum + group.tokens.length, 0)

const compactTokens: readonly ColorToken[] = [
  { name: 'color-kumo-canvas', tw: 'bg-kumo-canvas' },
  { name: 'color-kumo-base', tw: 'bg-kumo-base' },
  { name: 'color-kumo-recessed', tw: 'bg-kumo-recessed' },
  { name: 'text-color-kumo-strong', tw: 'text-kumo-strong' },
  { name: 'text-color-kumo-subtle', tw: 'text-kumo-subtle' },
  { name: 'text-color-kumo-brand', tw: 'text-kumo-brand' },
]

function useResolvedTokens(names: readonly string[], mode?: 'light' | 'dark') {
  const ref = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => {
    const node = ref.current ?? document.documentElement
    const styles = getComputedStyle(node)
    setValues(Object.fromEntries(names.map(name => [name, styles.getPropertyValue(`--${name}`).trim()])))
  }, [mode, names.join(',')])
  return { ref, values }
}

export function ThemePalette({ theme, compact = false }: { theme: 'light' | 'dark'; compact?: boolean }) {
  const groups: readonly ColorGroup[] = compact ? [{ label: '', tokens: compactTokens }] : colorGroups
  const names = groups.flatMap(g => g.tokens.map(token => token.name))
  const { ref, values } = useResolvedTokens(names, theme)
  return (
    <div
      ref={ref}
      data-theme="kumo"
      data-mode={theme}
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-kumo-line bg-kumo-canvas p-4 text-kumo-default"
    >
      <div className="flex items-center justify-between gap-2">
        <strong className="text-xs font-semibold text-kumo-strong">{theme === 'light' ? '浅色 · Kumo Light' : '深色 · Kumo Dark'}</strong>
        <Badge variant="outline">{theme}</Badge>
      </div>
      {groups.map(group => (
        <div key={group.label} className="flex min-w-0 flex-col gap-2">
          {group.label && (
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[11px] font-medium text-kumo-subtle">{group.label}</h4>
              <span className="text-[10px] tabular-nums text-kumo-inactive">{group.tokens.length}</span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-1.5">
            {group.tokens.map(({ name, tw }) => (
              <div key={name} className="ds-color-token flex min-w-0 items-center gap-2.5 rounded-lg border border-kumo-hairline bg-kumo-base px-2.5 py-2">
                <i className="size-6 shrink-0 rounded border border-kumo-line" style={{ background: `var(--${name})` }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <code className="truncate text-[11px] font-semibold text-kumo-strong">{tw}</code>
                    <span className="shrink-0 truncate text-[10px] tabular-nums text-kumo-subtle">{values[name] || 'light-dark()'}</span>
                  </div>
                  <code className="block truncate text-[10px] text-kumo-subtle">--{name}</code>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function FoundationPage({ id }: { id: 'colors' | 'typography' | 'spacing' | 'accessibility' }) {
  if (id === 'colors') {
    return (
      <div className="flex flex-col gap-6">
        <section id="ds-examples" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">浅色与深色</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">共 {totalSemanticColors} 个 Kumo 语义色</span>
          </div>
          <p className="text-xs text-kumo-subtle">由 @cloudflare/kumo 样式表自动驱动，切换 data-mode 即可全局响应。每个色块同时展示推荐 Tailwind 类名、CSS 变量与当前解析色值。</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ThemePalette theme="light" />
            <ThemePalette theme="dark" />
          </div>
        </section>
        <section id="ds-guidelines" className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-kumo-strong">使用规范</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">表面层级</h4><p className="mt-1 text-xs text-kumo-subtle">底层画布用 bg-kumo-canvas；侧栏与标题栏用 bg-kumo-elevated；主面板与卡片用 bg-kumo-base；轨道用 bg-kumo-recessed。</p></div>
            <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">文字层级</h4><p className="mt-1 text-xs text-kumo-subtle">标题用 text-kumo-strong；正文用 text-kumo-default；辅助信息用 text-kumo-subtle；占位用 text-kumo-inactive。</p></div>
            <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">状态与焦点</h4><p className="mt-1 text-xs text-kumo-subtle">品牌与选中用 kumo-brand；焦点环用 ring-kumo-focus；成功/警告/危险使用对应语义色。</p></div>
            <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">禁止硬编码</h4><p className="mt-1 text-xs text-kumo-subtle">业务组件不写十六进制或 Tailwind 裸色，全部引用 Kumo 语义工具类。</p></div>
          </div>
        </section>
      </div>
    )
  }

  if (id === 'typography') {
    const fontScale = [
      { tw: 'text-[10px]', cssVar: '—', source: '工作台微标', sample: '10px · 变量副标与技术标签' },
      { tw: 'text-[11px]', cssVar: '—', source: '工作台微标', sample: '11px · 1100 × 732 · 25% · 100%' },
      { tw: 'text-xs', cssVar: '--text-xs', source: 'Kumo 覆盖', sample: '12px · 12 项素材 · 本地库已持久化' },
      { tw: 'text-sm', cssVar: '--text-sm', source: 'Kumo 覆盖', sample: '13px · 把参考放在一起，让想法慢慢成形。' },
      { tw: 'text-base', cssVar: '--text-base', source: 'Kumo 覆盖', sample: '14px · 卡片标题与表单正文' },
      { tw: 'text-lg', cssVar: '--text-lg', source: 'Kumo 覆盖', sample: '16px · 工作空间设置' },
      { tw: 'text-xl', cssVar: '--text-xl', source: 'Tailwind v4', sample: '20px · 分区标题' },
      { tw: 'text-2xl', cssVar: '--text-2xl', source: 'Tailwind v4', sample: '24px · 素材工作台' },
      { tw: 'text-3xl', cssVar: '--text-3xl', source: 'Tailwind v4', sample: '30px · 展示标题' },
      { tw: 'text-4xl', cssVar: '--text-4xl', source: 'Tailwind v4', sample: '36px · 封面大字' },
      { tw: 'text-5xl', cssVar: '--text-5xl', source: 'Tailwind v4', sample: '48px · Aa' },
      { tw: 'text-6xl', cssVar: '--text-6xl', source: 'Tailwind v4', sample: '60px · Aa' },
      { tw: 'text-7xl', cssVar: '--text-7xl', source: 'Tailwind v4', sample: '72px · Aa' },
      { tw: 'text-8xl', cssVar: '--text-8xl', source: 'Tailwind v4', sample: '96px · Aa' },
      { tw: 'text-9xl', cssVar: '--text-9xl', source: 'Tailwind v4', sample: '128px · Aa' },
    ] as const

    const fontFamilies = [
      { tw: 'font-sans', cssVar: '--font-sans', label: '无衬线 / 宿主正文', note: 'body 默认使用 macOS 系统字体与 PingFang SC' },
      { tw: 'font-serif', cssVar: '--font-serif', label: '衬线字体', note: 'ui-serif / Georgia 离线回退栈' },
      { tw: 'font-mono', cssVar: '--font-mono', label: '等宽代码字体', note: 'ui-monospace / SFMono-Regular，用于 token 与代码片段' },
    ] as const

    const fontWeights = [
      { tw: 'font-thin', cssVar: '--font-weight-thin', value: '100' },
      { tw: 'font-extralight', cssVar: '--font-weight-extralight', value: '200' },
      { tw: 'font-light', cssVar: '--font-weight-light', value: '300' },
      { tw: 'font-normal', cssVar: '--font-weight-normal', value: '400' },
      { tw: 'font-medium', cssVar: '--font-weight-medium', value: '500' },
      { tw: 'font-semibold', cssVar: '--font-weight-semibold', value: '600' },
      { tw: 'font-bold', cssVar: '--font-weight-bold', value: '700' },
      { tw: 'font-extrabold', cssVar: '--font-weight-extrabold', value: '800' },
      { tw: 'font-black', cssVar: '--font-weight-black', value: '900' },
    ] as const

    const lineHeights = [
      { tw: 'leading-tight', cssVar: '--leading-tight', value: '1.25' },
      { tw: 'leading-snug', cssVar: '--leading-snug', value: '1.375' },
      { tw: 'leading-normal', cssVar: '--leading-normal', value: '1.5' },
      { tw: 'leading-relaxed', cssVar: '--leading-relaxed', value: '1.625' },
      { tw: 'leading-loose', cssVar: '--leading-loose', value: '2' },
    ] as const

    const trackings = [
      { tw: 'tracking-tighter', cssVar: '--tracking-tighter', value: '-0.05em' },
      { tw: 'tracking-tight', cssVar: '--tracking-tight', value: '-0.025em' },
      { tw: 'tracking-normal', cssVar: '--tracking-normal', value: '0em' },
      { tw: 'tracking-wide', cssVar: '--tracking-wide', value: '0.025em' },
      { tw: 'tracking-wider', cssVar: '--tracking-wider', value: '0.05em' },
      { tw: 'tracking-widest', cssVar: '--tracking-widest', value: '0.1em' },
    ] as const

    return <TypographyFoundation fontScale={fontScale} fontFamilies={fontFamilies} fontWeights={fontWeights} lineHeights={lineHeights} trackings={trackings} />
  }

  if (id === 'spacing') {
    return <SpacingFoundation />
  }

  return (
    <div className="flex flex-col gap-6">
      <section id="ds-examples" className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-kumo-strong">可以用键盘完成</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { icon: Keyboard, title: '焦点可见', text: 'Tab / Shift+Tab 遍历；Kumo ring-kumo-focus 标记焦点。' },
            { icon: Command, title: '编辑优先', text: '输入框保留 Cmd+Z 与中文候选，组合输入期间不触发内容快捷键。' },
            { icon: MousePointer2, title: 'Base UI 原语', text: 'Kumo 基于 Base UI，菜单/页签/模态均原生遵循 WAI-ARIA 规范。' },
            { icon: Check, title: '状态可读', text: '错误、选中、禁用与保存结果同时提供语义属性和可读文本。' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col gap-1.5 rounded-lg border border-kumo-line bg-kumo-base p-3.5">
              <Icon size={18} className="text-kumo-brand" />
              <h4 className="text-xs font-semibold text-kumo-strong">{title}</h4>
              <p className="text-xs text-kumo-subtle">{text}</p>
            </div>
          ))}
        </div>
      </section>
      <section id="ds-guidelines" className="rounded-lg border border-kumo-line bg-kumo-base p-4 text-xs text-kumo-subtle">
        <h3 className="mb-1 text-sm font-semibold text-kumo-strong">验收范围</h3>
        <p>已覆盖 macOS Electron 键盘、焦点、菜单漫游与中文输入法组合回归测试。</p>
      </section>
    </div>
  )
}

interface FontScaleItem {
  tw: string
  cssVar: string
  source: string
  sample: string
}

interface FontFamilyItem {
  tw: string
  cssVar: string
  label: string
  note: string
}

interface NamedTokenItem {
  tw: string
  cssVar: string
  value: string
}

function TypographyFoundation({
  fontScale,
  fontFamilies,
  fontWeights,
  lineHeights,
  trackings,
}: {
  fontScale: readonly FontScaleItem[]
  fontFamilies: readonly FontFamilyItem[]
  fontWeights: readonly NamedTokenItem[]
  lineHeights: readonly NamedTokenItem[]
  trackings: readonly NamedTokenItem[]
}) {
  const cssVars = [
    ...fontScale.map(item => item.cssVar).filter(v => v.startsWith('--')).map(v => v.slice(2)),
    ...fontScale.map(item => item.cssVar).filter(v => v.startsWith('--')).map(v => `${v.slice(2)}--line-height`),
    ...fontFamilies.map(item => item.cssVar.slice(2)),
  ]
  const { ref, values } = useResolvedTokens(cssVars)

  return (
    <div ref={ref} className="flex min-w-0 flex-col gap-6">
      <section id="ds-examples" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">字号与行高阶梯</h3>
          <span className="text-xs tabular-nums text-kumo-subtle">共 {fontScale.length} 档（含 Kumo 4 档覆盖）</span>
        </div>
        <p className="text-xs text-kumo-subtle">
          Kumo 在 <code className="text-kumo-default">theme-kumo.css</code> 中覆盖了 <code className="text-kumo-default">text-xs / sm / base / lg</code>（12 / 13 / 14 / 16px），其余字号沿用 Tailwind v4 默认阶梯。
        </p>
        <div className="flex min-w-0 flex-col divide-y divide-kumo-hairline overflow-hidden rounded-xl border border-kumo-line bg-kumo-base">
          {fontScale.map(item => {
            const key = item.cssVar.startsWith('--') ? item.cssVar.slice(2) : ''
            const resolvedSize = key ? values[key] : ''
            const resolvedLine = key ? values[`${key}--line-height`] : ''
            return (
              <div key={item.tw} className="flex min-w-0 flex-col gap-1.5 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="text-xs font-semibold text-kumo-strong">{item.tw}</code>
                    {item.cssVar !== '—' && <code className="text-[11px] text-kumo-subtle">{item.cssVar}</code>}
                    <Badge variant={item.source === 'Kumo 覆盖' ? 'secondary' : 'outline'}>{item.source}</Badge>
                  </div>
                  <span className="text-[11px] tabular-nums text-kumo-subtle">
                    {resolvedSize ? `${resolvedSize}${resolvedLine ? ` / lh ${resolvedLine}` : ''}` : item.sample.split(' · ')[0]}
                  </span>
                </div>
                <p className={`${item.tw} truncate text-kumo-default`}>{item.sample}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">字体族</h3>
          <span className="text-xs tabular-nums text-kumo-subtle">{fontFamilies.length} 组</span>
        </div>
        <div className="flex min-w-0 flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
          {fontFamilies.map(item => (
            <div key={item.tw} className="flex min-w-0 flex-col gap-1 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <code className="text-xs font-semibold text-kumo-strong">{item.tw}</code>
                  <code className="text-[11px] text-kumo-subtle">{item.cssVar}</code>
                </div>
                <span className="text-[11px] text-kumo-subtle">{item.label}</span>
              </div>
              <p className={`${item.tw} text-sm text-kumo-default`}>素材工作台 · Asset Workbench 0123456789</p>
              <span className="truncate text-[11px] text-kumo-subtle">{values[item.cssVar.slice(2)] || item.note}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">字重</h3>
          <span className="text-xs tabular-nums text-kumo-subtle">{fontWeights.length} 档</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {fontWeights.map(item => (
            <div key={item.tw} className="flex min-w-0 flex-col gap-1 rounded-lg border border-kumo-hairline bg-kumo-base px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <code className="truncate text-[11px] font-semibold text-kumo-strong">{item.tw}</code>
                <span className="text-[11px] tabular-nums text-kumo-subtle">{item.value}</span>
              </div>
              <p className={`${item.tw} text-sm text-kumo-default`}>素材工作台 Aa</p>
              <code className="truncate text-[10px] text-kumo-subtle">{item.cssVar}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">行高</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">{lineHeights.length} 档</span>
          </div>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {lineHeights.map(item => (
              <div key={item.tw} className="flex flex-col gap-1 px-3.5 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <code className="text-[11px] font-semibold text-kumo-strong">{item.tw}</code>
                  <span className="text-[11px] tabular-nums text-kumo-subtle">{item.value}</span>
                </div>
                <p className={`${item.tw} text-xs text-kumo-subtle`}>把参考放在一起，让想法慢慢成形。第二行用于观察行间距密度。</p>
                <code className="text-[10px] text-kumo-inactive">{item.cssVar}</code>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">字距</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">{trackings.length} 档</span>
          </div>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {trackings.map(item => (
              <div key={item.tw} className="flex flex-col gap-1 px-3.5 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <code className="text-[11px] font-semibold text-kumo-strong">{item.tw}</code>
                  <span className="text-[11px] tabular-nums text-kumo-subtle">{item.value}</span>
                </div>
                <p className={`${item.tw} text-xs text-kumo-default`}>ASSET WORKBENCH · 素材工作台</p>
                <code className="text-[10px] text-kumo-inactive">{item.cssVar}</code>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="ds-guidelines" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">字重规范</h4><p className="mt-1 text-xs text-kumo-subtle">正文 400（font-normal）；控件与强调 500（font-medium）；标题 600（font-semibold）。悬停时不改字重，避免文字抖动。</p></div>
        <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">等宽数字</h4><p className="mt-1 text-xs tabular-nums text-kumo-subtle">数量、缩放与尺寸统一加 <code className="text-kumo-default">tabular-nums</code>：25% · 100% · 1100 × 732。</p></div>
      </section>
    </div>
  )
}

function SpacingFoundation() {
  const spacingSteps = [
    { step: '0', px: 0, rem: '0rem' },
    { step: '0.5', px: 2, rem: '0.125rem' },
    { step: '1', px: 4, rem: '0.25rem' },
    { step: '1.5', px: 6, rem: '0.375rem' },
    { step: '2', px: 8, rem: '0.5rem' },
    { step: '2.5', px: 10, rem: '0.625rem' },
    { step: '3', px: 12, rem: '0.75rem' },
    { step: '3.5', px: 14, rem: '0.875rem' },
    { step: '4', px: 16, rem: '1rem' },
    { step: '5', px: 20, rem: '1.25rem' },
    { step: '6', px: 24, rem: '1.5rem' },
    { step: '8', px: 32, rem: '2rem' },
    { step: '10', px: 40, rem: '2.5rem' },
    { step: '12', px: 48, rem: '3rem' },
    { step: '16', px: 64, rem: '4rem' },
    { step: '20', px: 80, rem: '5rem' },
    { step: '24', px: 96, rem: '6rem' },
  ] as const

  const radii = [
    { tw: 'rounded-none', cssVar: '—', value: '0px' },
    { tw: 'rounded-xs', cssVar: '--radius-xs', value: '0.125rem (2px)' },
    { tw: 'rounded-sm', cssVar: '--radius-sm', value: '0.25rem (4px)' },
    { tw: 'rounded-md', cssVar: '--radius-md', value: '0.375rem (6px)' },
    { tw: 'rounded-lg', cssVar: '--radius-lg', value: '0.5rem (8px)' },
    { tw: 'rounded-xl', cssVar: '--radius-xl', value: '0.75rem (12px)' },
    { tw: 'rounded-2xl', cssVar: '--radius-2xl', value: '1rem (16px)' },
    { tw: 'rounded-3xl', cssVar: '--radius-3xl', value: '1.5rem (24px)' },
    { tw: 'rounded-4xl', cssVar: '--radius-4xl', value: '2rem (32px)' },
    { tw: 'rounded-full', cssVar: '—', value: '9999px' },
  ] as const

  const shadows = [
    { tw: 'shadow-2xs', cssVar: '--shadow-2xs' },
    { tw: 'shadow-xs', cssVar: '--shadow-xs' },
    { tw: 'shadow-sm', cssVar: '--shadow-sm' },
    { tw: 'shadow-md', cssVar: '--shadow-md' },
    { tw: 'shadow-lg', cssVar: '--shadow-lg' },
    { tw: 'shadow-xl', cssVar: '--shadow-xl' },
    { tw: 'shadow-2xl', cssVar: '--shadow-2xl' },
  ] as const

  const breakpoints = [
    { tw: 'sm:', cssVar: '--breakpoint-sm', value: '40rem (640px)' },
    { tw: 'md:', cssVar: '--breakpoint-md', value: '48rem (768px)' },
    { tw: 'lg:', cssVar: '--breakpoint-lg', value: '64rem (1024px)' },
    { tw: 'xl:', cssVar: '--breakpoint-xl', value: '80rem (1280px)' },
    { tw: '2xl:', cssVar: '--breakpoint-2xl', value: '96rem (1536px)' },
  ] as const

  const containers = [
    { tw: 'max-w-3xs', cssVar: '--container-3xs', value: '16rem (256px)' },
    { tw: 'max-w-2xs', cssVar: '--container-2xs', value: '18rem (288px)' },
    { tw: 'max-w-xs', cssVar: '--container-xs', value: '20rem (320px)' },
    { tw: 'max-w-sm', cssVar: '--container-sm', value: '24rem (384px)' },
    { tw: 'max-w-md', cssVar: '--container-md', value: '28rem (448px)' },
    { tw: 'max-w-lg', cssVar: '--container-lg', value: '32rem (512px)' },
    { tw: 'max-w-xl', cssVar: '--container-xl', value: '36rem (576px)' },
    { tw: 'max-w-2xl', cssVar: '--container-2xl', value: '42rem (672px)' },
    { tw: 'max-w-3xl', cssVar: '--container-3xl', value: '48rem (768px)' },
    { tw: 'max-w-4xl', cssVar: '--container-4xl', value: '56rem (896px)' },
    { tw: 'max-w-5xl', cssVar: '--container-5xl', value: '64rem (1024px)' },
    { tw: 'max-w-6xl', cssVar: '--container-6xl', value: '72rem (1152px)' },
    { tw: 'max-w-7xl', cssVar: '--container-7xl', value: '80rem (1280px)' },
  ] as const

  const motions = [
    { tw: 'transition', cssVar: '--default-transition-duration', value: '100ms（Kumo 覆盖，原 150ms）' },
    { tw: 'ease-bounce', cssVar: '--ease-bounce', value: 'cubic-bezier(0.2, 0, 0, 1.5)（Kumo）' },
    { tw: 'ease-in', cssVar: '--ease-in', value: 'cubic-bezier(0.4, 0, 1, 1)' },
    { tw: 'ease-out', cssVar: '--ease-out', value: 'cubic-bezier(0, 0, 0.2, 1)' },
    { tw: 'ease-in-out', cssVar: '--ease-in-out', value: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  ] as const

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section id="ds-examples" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">4px 间距基准与完整阶梯</h3>
          <code className="text-[11px] text-kumo-subtle">--spacing: 0.25rem (4px)</code>
        </div>
        <p className="text-xs text-kumo-subtle">
          Tailwind v4 以 <code className="text-kumo-default">--spacing</code> 为基准，所有 <code className="text-kumo-default">p-* / px-* / py-* / m-* / gap-* / size-*</code> 按 <code className="text-kumo-default">calc(var(--spacing) * N)</code> 动态计算。
        </p>
        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-kumo-line bg-kumo-base p-4">
          {spacingSteps.map(({ step, px, rem }) => (
            <div key={step} className="flex min-w-0 items-center gap-3 text-xs">
              <code className="w-16 shrink-0 font-semibold text-kumo-strong">p-{step}</code>
              <code className="w-16 shrink-0 text-[11px] text-kumo-subtle">gap-{step}</code>
              <span className="w-24 shrink-0 tabular-nums text-[11px] text-kumo-subtle">{px}px · {rem}</span>
              <div className="min-w-0 flex-1 overflow-hidden">
                <i className="block h-2.5 max-w-full rounded-xs bg-kumo-brand" style={{ width: `${Math.max(px, 2)}px`, opacity: px === 0 ? 0.2 : 1 }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">圆角体系</h3>
          <span className="text-xs tabular-nums text-kumo-subtle">{radii.length} 档</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {radii.map(item => (
            <div key={item.tw} className="flex min-w-0 flex-col gap-2 rounded-lg border border-kumo-hairline bg-kumo-base p-3">
              <div className={`${item.tw} h-10 w-full border border-kumo-line bg-kumo-recessed`} />
              <div className="min-w-0">
                <code className="block truncate text-[11px] font-semibold text-kumo-strong">{item.tw}</code>
                <span className="block truncate text-[10px] tabular-nums text-kumo-subtle">{item.value}</span>
                {item.cssVar !== '—' && <code className="block truncate text-[10px] text-kumo-inactive">{item.cssVar}</code>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">Kumo 控件尺度</h3>
          <span className="text-xs text-kumo-subtle">xs / sm / base / lg</span>
        </div>
        <div className="flex flex-col gap-4 rounded-xl border border-kumo-line bg-kumo-base p-4">
          <div className="flex flex-wrap items-end gap-3">
            {(['xs', 'sm', 'base', 'lg'] as const).map(size => (
              <div key={size} className="flex flex-col items-center gap-1.5">
                <Button size={size} variant="outline">Button {size}</Button>
                <code className="text-[11px] text-kumo-subtle">size=&quot;{size}&quot;</code>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 border-t border-kumo-hairline pt-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['xs', 'sm', 'base', 'lg'] as const).map(size => (
              <div key={size} className="flex min-w-0 flex-col gap-1.5">
                <Input size={size} aria-label={`输入框尺寸 ${size}`} placeholder={`Input ${size}`} readOnly />
                <code className="text-[11px] text-kumo-subtle">size=&quot;{size}&quot;</code>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-kumo-strong">阴影层级</h3>
          <span className="text-xs tabular-nums text-kumo-subtle">{shadows.length} 档</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shadows.map(item => (
            <div key={item.tw} className={`${item.tw} flex min-w-0 flex-col gap-1 rounded-lg border border-kumo-hairline bg-kumo-base p-3`}>
              <code className="truncate text-[11px] font-semibold text-kumo-strong">{item.tw}</code>
              <code className="truncate text-[10px] text-kumo-subtle">{item.cssVar}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">响应式断点</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">{breakpoints.length} 档</span>
          </div>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {breakpoints.map(item => (
              <div key={item.tw} className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <code className="font-semibold text-kumo-strong">{item.tw}</code>
                  <code className="text-[10px] text-kumo-subtle">{item.cssVar}</code>
                </div>
                <span className="tabular-nums text-[11px] text-kumo-subtle">{item.value}</span>
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">动效时长与缓动</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">{motions.length} 项</span>
          </div>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {motions.map(item => (
              <div key={item.tw} className="flex flex-col gap-0.5 px-3.5 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <code className="font-semibold text-kumo-strong">{item.tw}</code>
                  <code className="truncate text-[10px] text-kumo-subtle">{item.cssVar}</code>
                </div>
                <span className="truncate text-[10px] text-kumo-subtle">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-kumo-strong">容器宽度</h3>
            <span className="text-xs tabular-nums text-kumo-subtle">{containers.length} 档</span>
          </div>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {containers.map(item => (
              <div key={item.tw} className="flex items-center justify-between gap-2 px-3.5 py-1.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <code className="font-semibold text-kumo-strong">{item.tw}</code>
                  <code className="truncate text-[10px] text-kumo-subtle">{item.cssVar}</code>
                </div>
                <span className="shrink-0 tabular-nums text-[11px] text-kumo-subtle">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="ds-guidelines" className="rounded-xl border border-kumo-line bg-kumo-base p-4 text-xs leading-relaxed text-kumo-subtle">
        <h3 className="mb-2 text-sm font-semibold text-kumo-strong">使用规范</h3>
        <ul className="list-disc space-y-1 pl-4">
          <li>全部间距与圆角使用 Tailwind 4px 栅格类（如 <code className="text-kumo-default">gap-2</code>、<code className="text-kumo-default">px-4</code>、<code className="text-kumo-default">rounded-lg</code>）。</li>
          <li>紧凑工具栏用 Kumo <code className="text-kumo-default">size=&quot;xs&quot; / &quot;sm&quot;</code>，常规表单用 <code className="text-kumo-default">size=&quot;base&quot;</code>。</li>
          <li>遵守 <code className="text-kumo-default">prefers-reduced-motion</code>，在减少动效模式下关闭过渡。</li>
        </ul>
      </section>
    </div>
  )
}

/**
 * [INPUT]: @cloudflare/kumo 语义色变量、Badge 与 Button。
 * [OUTPUT]: ThemePalette 与 FoundationPage，展示 Kumo 颜色、排版、间距与可访问性。
 * [POS]: 设计系统文档的基础规范页；色值全部读取 Kumo CSS 变量。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from 'react'
import { Check, Command, Keyboard, MousePointer2 } from 'lucide-react'
import { Badge, Button } from '@cloudflare/kumo'

const colorGroups = [
  { label: '表面与背景', names: ['color-kumo-canvas', 'color-kumo-elevated', 'color-kumo-recessed', 'color-kumo-base', 'color-kumo-tint', 'color-kumo-contrast'] },
  { label: '文字层级', names: ['text-color-kumo-strong', 'text-color-kumo-default', 'text-color-kumo-subtle', 'text-color-kumo-inactive', 'text-color-kumo-inverse'] },
  { label: '品牌与状态', names: ['text-color-kumo-brand', 'text-color-kumo-link', 'text-color-kumo-success', 'text-color-kumo-warning', 'text-color-kumo-danger'] },
]

const compactNames = ['color-kumo-canvas', 'color-kumo-base', 'color-kumo-recessed', 'text-color-kumo-strong', 'text-color-kumo-subtle', 'text-color-kumo-brand']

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
  const names = compact ? compactNames : colorGroups.flatMap(g => g.names)
  const { ref, values } = useResolvedTokens(names, theme)
  return (
    <div
      ref={ref}
      data-theme={theme}
      data-mode={theme}
      className="flex flex-col gap-3 rounded-xl border border-kumo-line bg-kumo-canvas p-4 text-kumo-default"
    >
      <div className="flex items-center justify-between gap-2">
        <strong className="text-xs font-semibold text-kumo-strong">{theme === 'light' ? '浅色 · Kumo Light' : '深色 · Kumo Dark'}</strong>
        <Badge variant="outline">{theme}</Badge>
      </div>
      {(compact ? [{ label: '', names }] : colorGroups).map(group => (
        <div key={group.label} className="flex flex-col gap-2">
          {group.label && <h4 className="text-[11px] font-medium text-kumo-subtle">{group.label}</h4>}
          <div className="grid grid-cols-2 gap-2">
            {group.names.map(name => (
              <div key={name} className="ds-color-token flex items-center gap-2 rounded-lg border border-kumo-hairline bg-kumo-base p-2">
                <i className="size-6 shrink-0 rounded border border-kumo-line" style={{ background: `var(--${name})` }} />
                <div className="min-w-0">
                  <code className="block truncate text-[10px] font-medium text-kumo-strong">--{name}</code>
                  <span className="block truncate text-[10px] text-kumo-subtle">{values[name] || 'light-dark()'}</span>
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
          <h3 className="text-sm font-semibold text-kumo-strong">浅色与深色</h3>
          <p className="text-xs text-kumo-subtle">由 @cloudflare/kumo 通过 CSS light-dark() 自动驱动，切换 data-mode 即可全局响应。</p>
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
    const samples = [
      ['text-2xl font-semibold', '页面标题 · 24px', '素材工作台'],
      ['text-base font-semibold', '浮层标题 · 16px', '工作空间设置'],
      ['text-sm font-medium', '卡片标题 · 14px', '建筑立面参考'],
      ['text-[13px]', '桌面正文 · 13px', '把参考放在一起，让想法慢慢成形。'],
      ['text-xs text-kumo-subtle', '辅助说明 · 12px', '12 项素材 · 本地库已持久化'],
      ['text-[11px] tabular-nums text-kumo-subtle', '微标计数 · 11px', '1100 × 732 · 25% · 100%'],
    ] as const
    return (
      <div className="flex flex-col gap-6">
        <section id="ds-examples" className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-kumo-strong">字体层级</h3>
          <p className="text-xs text-kumo-subtle">使用 macOS 系统字体与中文系统字体，离线可用，不下载第三方字体。</p>
          <div className="flex flex-col divide-y divide-kumo-hairline rounded-xl border border-kumo-line bg-kumo-base">
            {samples.map(([cls, label, text]) => (
              <div key={label} className="flex flex-col gap-1 px-4 py-3">
                <span className="text-[11px] text-kumo-subtle">{label}</span>
                <p className={cls}>{text}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="ds-guidelines" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">字重</h4><p className="mt-1 text-xs text-kumo-subtle">正文 400；控件与强调 500；标题 600。悬停时不改字重，避免文字抖动。</p></div>
          <div className="rounded-lg border border-kumo-line bg-kumo-base p-3.5"><h4 className="text-xs font-semibold text-kumo-strong">等宽数字</h4><p className="mt-1 text-xs tabular-nums text-kumo-subtle">数量、缩放与尺寸使用 tabular-nums：25% · 100% · 1100 × 732。</p></div>
        </section>
      </div>
    )
  }

  if (id === 'spacing') {
    const spaces = [1, 2, 3, 4, 6, 8] as const
    return (
      <div className="flex flex-col gap-6">
        <section id="ds-examples" className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-kumo-strong">4px 间距基准与控件尺度</h3>
          <div className="flex flex-col gap-2 rounded-xl border border-kumo-line bg-kumo-base p-4">
            {spaces.map(n => (
              <div key={n} className="flex items-center gap-3 text-xs">
                <code className="w-12 text-kumo-subtle">p-{n}</code>
                <span className="w-10 tabular-nums text-kumo-subtle">{n * 4}px</span>
                <i className="h-3 rounded bg-kumo-brand" style={{ width: `${n * 4}px` }} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-kumo-line bg-kumo-base p-4">
            {(['xs', 'sm', 'base', 'lg'] as const).map(size => (
              <div key={size} className="flex flex-col items-center gap-1.5">
                <Button size={size} variant="outline">{size}</Button>
                <code className="text-[11px] text-kumo-subtle">{size}</code>
              </div>
            ))}
          </div>
        </section>
        <section id="ds-guidelines" className="rounded-xl border border-kumo-line bg-kumo-base p-4 text-xs leading-relaxed text-kumo-subtle">
          <h3 className="mb-2 text-sm font-semibold text-kumo-strong">使用规范</h3>
          <ul className="list-disc space-y-1 pl-4">
            <li>全部间距与圆角使用 Tailwind 4px 栅格类（gap-2、px-4、rounded-lg）。</li>
            <li>紧凑工具栏用 Kumo size="xs" / "sm"，常规表单用 size="base"。</li>
            <li>遵守 prefers-reduced-motion，在减少动效模式下关闭过渡。</li>
          </ul>
        </section>
      </div>
    )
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

/**
 * [INPUT]: catalog 元数据、ComponentExample / PatternExample 与 @cloudflare/kumo 组件。
 * [OUTPUT]: ComponentPage 与 PatternPage，含预览/代码切换、复制回退与 API 参数表。
 * [POS]: 设计系统详情页主体；全部样式由 Tailwind + Kumo 语义 token 驱动。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useRef, useState } from 'react'
import { Check, Copy, Plus } from 'lucide-react'
import { Button, Tabs } from '@cloudflare/kumo'
import { componentDocs, patternDocs, type ComponentId } from './catalog'
import { ComponentExample, PatternExample, type PatternId } from './examples'

function CodeFrame({ code, preview }: { code: string; preview: React.ReactNode }) {
  const [tab, setTab] = useState('preview')
  const [status, setStatus] = useState('')
  const codeRef = useRef<HTMLElement>(null)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setStatus('已复制代码')
    } catch {
      const node = codeRef.current
      if (node) {
        const range = document.createRange()
        range.selectNodeContents(node)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
      setStatus('复制受限，已选中代码')
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-kumo-line bg-kumo-base">
      <div className="flex items-center justify-between gap-2 border-b border-kumo-hairline bg-kumo-recessed/50 px-3 py-2">
        <Tabs
          size="sm"
          variant="segmented"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: 'preview', label: '预览' },
            { value: 'code', label: '代码' },
          ]}
        />
        {tab === 'code' && (
          <div className="flex items-center gap-2">
            {status && <span role="status" className="text-[11px] text-kumo-subtle">{status}</span>}
            <Button variant="outline" size="xs" onClick={() => void copyCode()}>
              {status === '已复制代码' ? <Check size={12} className="mr-1" /> : <Copy size={12} className="mr-1" />}
              复制代码
            </Button>
          </div>
        )}
      </div>
      {tab === 'preview' ? (
        <div className="flex min-h-[120px] items-center justify-center p-6">{preview}</div>
      ) : (
        <pre className="ds-frame-code overflow-x-auto bg-kumo-recessed/30 p-4 font-mono text-xs leading-relaxed text-kumo-default">
          <code ref={codeRef}>{code}</code>
        </pre>
      )}
    </div>
  )
}

export function ComponentPage({ id }: { id: ComponentId }) {
  const doc = componentDocs.find(item => item.id === id)!
  return (
    <div className="flex flex-col gap-6">
      <section id="ds-examples" className="flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-kumo-strong">示例与变体</h3>
        <CodeFrame code={doc.code} preview={<ComponentExample id={id} interactive />} />
        {id === 'button' && (
          <div className="flex flex-col gap-3 rounded-xl border border-kumo-line bg-kumo-base p-4">
            <h4 className="text-xs font-semibold text-kumo-strong">行动层级</h4>
            <div className="flex flex-wrap gap-3">
              {(['primary', 'secondary', 'outline', 'ghost', 'destructive'] as const).map(variant => (
                <div key={variant} className="flex flex-col items-center gap-1">
                  <Button variant={variant} size="sm">{variant}</Button>
                  <code className="text-[10px] text-kumo-subtle">{variant}</code>
                </div>
              ))}
            </div>
            <h4 className="mt-2 text-xs font-semibold text-kumo-strong">尺寸与图标</h4>
            <div className="flex flex-wrap items-end gap-3">
              {(['xs', 'sm', 'base', 'lg'] as const).map(size => (
                <div key={size} className="flex flex-col items-center gap-1">
                  <Button variant="outline" size={size}>{size}</Button>
                  <code className="text-[10px] text-kumo-subtle">{size}</code>
                </div>
              ))}
              <div className="flex flex-col items-center gap-1">
                <Button variant="outline" shape="square" aria-label="示例添加"><Plus size={16} /></Button>
                <code className="text-[10px] text-kumo-subtle">square</code>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Button variant="outline" size="sm" disabled>不可用</Button>
                <code className="text-[10px] text-kumo-subtle">disabled</code>
              </div>
            </div>
          </div>
        )}
      </section>

      <section id="ds-guidelines" className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-kumo-strong">使用规范</h3>
        <div className="rounded-xl border border-kumo-line bg-kumo-base p-4 text-xs leading-relaxed text-kumo-subtle">
          <p className="mb-2 text-kumo-default">{doc.usage}</p>
          <ul className="list-disc space-y-1 pl-4">
            {doc.rules.map(rule => <li key={rule}>{rule}</li>)}
          </ul>
          <pre className="mt-3 overflow-x-auto rounded-md border border-kumo-danger/30 bg-kumo-danger-tint/40 px-3 py-2 font-mono text-[11px] text-kumo-danger">
            {doc.avoid}
          </pre>
        </div>
      </section>

      <section id="ds-api" className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-kumo-strong">API 参考</h3>
        <div className="overflow-x-auto rounded-xl border border-kumo-line bg-kumo-base">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-kumo-line bg-kumo-recessed/50 text-kumo-subtle">
                <th className="px-3 py-2 font-medium">属性</th>
                <th className="px-3 py-2 font-medium">类型</th>
                <th className="px-3 py-2 font-medium">默认值</th>
                <th className="px-3 py-2 font-medium">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kumo-hairline">
              {doc.api.map(([prop, type, def, desc]) => (
                <tr key={prop}>
                  <td className="px-3 py-2 font-mono font-medium text-kumo-strong">{prop}</td>
                  <td className="px-3 py-2 font-mono text-kumo-subtle">{type}</td>
                  <td className="px-3 py-2 font-mono text-kumo-subtle">{def}</td>
                  <td className="px-3 py-2 text-kumo-default">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export function PatternPage({ id }: { id: PatternId }) {
  const doc = patternDocs.find(item => item.id === id)!
  return (
    <div className="flex flex-col gap-6">
      <section id="ds-examples" className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-kumo-strong">组合示例</h3>
        <div className="flex min-h-[140px] items-center justify-center rounded-xl border border-kumo-line bg-kumo-base p-6">
          <PatternExample id={id} />
        </div>
      </section>
      <section id="ds-guidelines" className="rounded-xl border border-kumo-line bg-kumo-base p-4 text-xs leading-relaxed text-kumo-subtle">
        <h3 className="mb-2 text-sm font-semibold text-kumo-strong">设计意图</h3>
        <p>{doc.description}。所有外观与状态统一由 @cloudflare/kumo 与 Tailwind 语义类组合，不另建独立皮肤。</p>
      </section>
      <section id="ds-api" className="rounded-xl border border-kumo-line bg-kumo-base p-4 text-xs text-kumo-subtle">
        <h3 className="mb-1 text-sm font-semibold text-kumo-strong">组合来源</h3>
        <p>@cloudflare/kumo（Button / Input / Tabs / DropdownMenu / Empty）+ Tailwind CSS v4 布局类。</p>
      </section>
    </div>
  )
}

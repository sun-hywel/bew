/**
 * [INPUT]: React 原生 textarea 与产品 token。
 * [OUTPUT]: Textarea，保留原生编辑、撤销和 IME 行为。
 * [POS]: shadcn base-nova 多行输入起点；原生元素无需另造交互原语。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
function Textarea({ className, ...props }: ComponentProps<'textarea'>) { return <textarea data-slot="textarea" className={cn('ui-textarea', className)} {...props} /> }
export { Textarea }

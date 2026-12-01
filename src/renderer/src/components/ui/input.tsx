/**
 * [INPUT]: Base UI Input、原生输入属性与产品 token。
 * [OUTPUT]: Input，保留原生 onChange / IME / ref 接口。
 * [POS]: shadcn base-nova 输入起点；共享所有业务输入的视觉和状态。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps } from 'react'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from '@/lib/utils'
function Input({ className, ...props }: ComponentProps<'input'>) { return <InputPrimitive data-slot="input" className={cn('ui-input', className)} {...props} /> }
export { Input }

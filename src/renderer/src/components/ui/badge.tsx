/**
 * [INPUT]: Base UI useRender / mergeProps、CVA 与产品 token。
 * [OUTPUT]: Badge / badgeVariants，支持 render 的标签组合。
 * [POS]: shadcn base-nova 标签源码起点；由产品 token 控制外观。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
const badgeVariants = cva('ui-badge', { variants: { variant: { default: '', secondary: '', destructive: '', outline: '', ghost: '', link: '' } }, defaultVariants: { variant: 'default' } })
function Badge({ className, variant = 'default', render, ...props }: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({ defaultTagName: 'span', render, state: { slot: 'badge', variant }, props: mergeProps<'span'>({ className: cn(badgeVariants({ variant }), className) }, props) })
}
export { Badge, badgeVariants }

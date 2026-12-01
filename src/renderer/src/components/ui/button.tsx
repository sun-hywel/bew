/**
 * [INPUT]: Base UI Button、CVA 与产品 token。
 * [OUTPUT]: Button / buttonVariants，支持 render 组合及统一变体/尺寸。
 * [POS]: shadcn base-nova 源码起点，产品按钮的唯一实现。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva('ui-button', {
  variants: {
    variant: { default: '', outline: '', secondary: '', ghost: '', destructive: '', link: '' },
    size: { default: '', xs: '', sm: '', lg: '', icon: '', 'icon-xs': '', 'icon-sm': '', 'icon-lg': '' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
function Button({ className, variant = 'default', size = 'default', ...props }: Omit<ButtonPrimitive.Props, 'className'> & { className?: string } & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive data-slot="button" data-variant={variant} data-size={size} className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
export { Button, buttonVariants }

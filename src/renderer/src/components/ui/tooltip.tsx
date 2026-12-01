/**
 * [INPUT]: Base UI Tooltip 与产品 token。
 * [OUTPUT]: Tooltip Provider/Root/Trigger/Popup 组合，render 复用已有按钮。
 * [POS]: shadcn base-nova 起点；位置计算和可访问提示由 Base UI 提供。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip'
import { cn } from '@/lib/utils'
function TooltipProvider({ delay = 350, ...props }: TooltipPrimitive.Provider.Props) { return <TooltipPrimitive.Provider delay={delay} {...props} /> }
function Tooltip(props: TooltipPrimitive.Root.Props) { return <TooltipPrimitive.Root {...props} /> }
function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) { return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} /> }
function TooltipContent({ className, side = 'top', sideOffset = 8, align = 'center', alignOffset = 0, children, ...props }: Omit<TooltipPrimitive.Popup.Props, 'className'> & { className?: string } & Pick<TooltipPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return <TooltipPrimitive.Portal><TooltipPrimitive.Positioner side={side} sideOffset={sideOffset} align={align} alignOffset={alignOffset} className="ui-tooltip-positioner"><TooltipPrimitive.Popup role="tooltip" data-slot="tooltip-content" className={cn('ui-tooltip', className)} {...props}>{children}</TooltipPrimitive.Popup></TooltipPrimitive.Positioner></TooltipPrimitive.Portal>
}
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }

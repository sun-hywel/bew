/**
 * [INPUT]: Base UI Menu、产品 token 与 cn。
 * [OUTPUT]: 本产品需要的菜单 Root/Trigger/Positioner/Popup/Group/Label/Item/Separator。
 * [POS]: shadcn base-nova 菜单起点；定位、漫游、禁用与关闭由 Base UI 管理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import { cn } from '@/lib/utils'
function DropdownMenu(props: MenuPrimitive.Root.Props) { return <MenuPrimitive.Root {...props} /> }
function DropdownMenuTrigger(props: MenuPrimitive.Trigger.Props) { return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} /> }
function DropdownMenuContent({ className, children, align = 'start', alignOffset = 0, side = 'bottom', sideOffset = 8, ...props }: Omit<MenuPrimitive.Popup.Props, 'className'> & { className?: string } & Pick<MenuPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return <MenuPrimitive.Portal><MenuPrimitive.Positioner className="ui-menu-positioner" align={align} alignOffset={alignOffset} side={side} sideOffset={sideOffset}><MenuPrimitive.Popup data-slot="dropdown-menu-content" className={cn('ui-menu-content', className)} {...props}><MenuPrimitive.Group>{children}</MenuPrimitive.Group></MenuPrimitive.Popup></MenuPrimitive.Positioner></MenuPrimitive.Portal>
}
function DropdownMenuGroup(props: MenuPrimitive.Group.Props) { return <MenuPrimitive.Group {...props} /> }
function DropdownMenuLabel({ className, ...props }: Omit<MenuPrimitive.GroupLabel.Props, 'className'> & { className?: string }) { return <MenuPrimitive.GroupLabel data-slot="dropdown-menu-label" className={cn('ui-menu-label', className)} {...props} /> }
function DropdownMenuItem({ className, variant = 'default', ...props }: Omit<MenuPrimitive.Item.Props, 'className'> & { className?: string; variant?: 'default' | 'destructive' }) { return <MenuPrimitive.Item data-slot="dropdown-menu-item" data-variant={variant} className={cn('ui-menu-item', className)} {...props} /> }
function DropdownMenuSeparator({ className, ...props }: Omit<MenuPrimitive.Separator.Props, 'className'> & { className?: string }) { return <MenuPrimitive.Separator data-slot="dropdown-menu-separator" className={cn('ui-menu-separator', className)} {...props} /> }
export { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator }

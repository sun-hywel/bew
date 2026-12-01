/**
 * [INPUT]: Base UI Tabs、CVA 与产品 token。
 * [OUTPUT]: Tabs/List/Tab/Panel 组合与产品视图切换样式。
 * [POS]: shadcn base-nova 页签起点；键盘漫游由 Base UI 实现。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
function Tabs({ className, orientation = 'horizontal', ...props }: Omit<TabsPrimitive.Root.Props, 'className'> & { className?: string }) { return <TabsPrimitive.Root data-slot="tabs" orientation={orientation} className={cn('ui-tabs', className)} {...props} /> }
const tabsListVariants = cva('ui-tabs-list', { variants: { variant: { default: '', line: '' } }, defaultVariants: { variant: 'default' } })
function TabsList({ className, variant = 'default', activateOnFocus = true, ...props }: Omit<TabsPrimitive.List.Props, 'className'> & { className?: string } & VariantProps<typeof tabsListVariants>) { return <TabsPrimitive.List activateOnFocus={activateOnFocus} data-slot="tabs-list" data-variant={variant} className={cn(tabsListVariants({ variant }), className)} {...props} /> }
function TabsTrigger({ className, ...props }: Omit<TabsPrimitive.Tab.Props, 'className'> & { className?: string }) { return <TabsPrimitive.Tab data-slot="tabs-trigger" className={cn('ui-tabs-trigger', className)} {...props} /> }
function TabsContent({ className, ...props }: Omit<TabsPrimitive.Panel.Props, 'className'> & { className?: string }) { return <TabsPrimitive.Panel data-slot="tabs-content" className={cn('ui-tabs-content', className)} {...props} /> }
export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }

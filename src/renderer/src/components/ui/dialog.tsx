/**
 * [INPUT]: Base UI Dialog、Button 和产品 token。
 * [OUTPUT]: Dialog 的 Root/Portal/Backdrop/Popup/Title/Description 组合，Popup 可定制 backdrop 类名。
 * [POS]: shadcn base-nova 对话框起点；焦点与关闭由 Base UI 管理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps } from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

function Dialog(props: DialogPrimitive.Root.Props) { return <DialogPrimitive.Root {...props} /> }
function DialogTrigger(props: DialogPrimitive.Trigger.Props) { return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} /> }
function DialogPortal(props: DialogPrimitive.Portal.Props) { return <DialogPrimitive.Portal {...props} /> }
function DialogClose(props: DialogPrimitive.Close.Props) { return <DialogPrimitive.Close data-slot="dialog-close" {...props} /> }
function DialogOverlay({ className, ...props }: Omit<DialogPrimitive.Backdrop.Props, 'className'> & { className?: string }) {
  return <DialogPrimitive.Backdrop data-slot="dialog-overlay" className={cn('ui-dialog-backdrop', className)} {...props} />
}
function DialogContent({ className, children, showCloseButton = true, showOverlay = true, overlayClassName, ...props }: Omit<DialogPrimitive.Popup.Props, 'className'> & { className?: string; showCloseButton?: boolean; showOverlay?: boolean; overlayClassName?: string }) {
  return <DialogPortal>{showOverlay && <DialogOverlay className={overlayClassName} />}<DialogPrimitive.Popup data-slot="dialog-content" className={cn('ui-dialog-content', className)} {...props}>{children}{showCloseButton && <DialogClose render={<Button variant="ghost" size="icon-sm" className="ui-dialog-close" />} aria-label="关闭对话框"><X size={16} /></DialogClose>}</DialogPrimitive.Popup></DialogPortal>
}
function DialogHeader({ className, ...props }: ComponentProps<'div'>) { return <div data-slot="dialog-header" className={cn('ui-dialog-header', className)} {...props} /> }
function DialogFooter({ className, children, showCloseButton = false, ...props }: ComponentProps<'div'> & { showCloseButton?: boolean }) {
  return <div data-slot="dialog-footer" className={cn('ui-dialog-footer', className)} {...props}>{children}{showCloseButton && <DialogClose render={<Button variant="outline" />}>关闭</DialogClose>}</div>
}
function DialogTitle({ className, ...props }: Omit<DialogPrimitive.Title.Props, 'className'> & { className?: string }) { return <DialogPrimitive.Title data-slot="dialog-title" className={cn('ui-dialog-title', className)} {...props} /> }
function DialogDescription({ className, ...props }: Omit<DialogPrimitive.Description.Props, 'className'> & { className?: string }) { return <DialogPrimitive.Description data-slot="dialog-description" className={cn('ui-dialog-description', className)} {...props} /> }
export { Dialog, DialogTrigger, DialogPortal, DialogClose, DialogOverlay, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription }

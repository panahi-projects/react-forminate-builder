"use client"

import { createContext, forwardRef, useContext, type ComponentProps, type ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx as cn } from 'clsx'
import { Slot } from '@radix-ui/react-slot'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from 'lucide-react'
import { useI18n } from './i18n.js'

const buttonVariants = cva('fb-button', {
  variants: {
    variant: { default: 'fb-primary', outline: 'fb-outline', ghost: 'fb-ghost', destructive: 'fb-danger' },
    size: { default: 'fb-md', sm: 'fb-sm', icon: 'fb-icon', xs: 'fb-xs' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp type="button" ref={ref} data-slot="button" className={buttonVariants({ variant, size, className })} {...props} />
  },
)

export function IconButton({ title, children, ...props }: ButtonProps & { title: string }) {
  return <Button variant="ghost" size="icon" title={title} aria-label={title} {...props}>{children}</Button>
}

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(({ className, ...props }, ref) =>
  <input data-slot="input" ref={ref} className={cn('fb-input', className)} {...props} />)

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn('fb-input fb-textarea', className)} {...props} />
}

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return <SwitchPrimitive.Root data-slot="switch" className={cn('fb-switch', className)} {...props}>
    <SwitchPrimitive.Thumb data-slot="switch-thumb" />
  </SwitchPrimitive.Root>
}

export function DropdownMenu(props: ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  const { dir } = useI18n()
  return <DropdownMenuPrimitive.Root dir={dir} {...props} />
}
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger
export const MenuHost = createContext<HTMLElement | null>(null)
export function DropdownMenuContent({ className, sideOffset = 6, ...props }: ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  const { locale } = useI18n()
  const container = useContext(MenuHost)
  return <DropdownMenuPrimitive.Portal container={container}>
    <DropdownMenuPrimitive.Content lang={locale} data-slot="dropdown-menu-content" sideOffset={sideOffset} align="end"
      className={cn('fb-menu', className)} {...props} />
  </DropdownMenuPrimitive.Portal>
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return <DropdownMenuPrimitive.Item data-slot="dropdown-menu-item" className={cn('fb-menu-item', className)} {...props} />
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return <span className={cn('fb-select', className)}>
    <select className="fb-input" {...props}>{children}</select><ChevronDown size={15} />
  </span>
}

export function Section({ title, children, open, count }: {
  title: string; children: ReactNode; open?: boolean; count?: number
}) {
  const { t, number } = useI18n()
  return <details className="fb-section" open={open}>
    <summary>{t(title)}{!!count && <span className="fb-badge">{number(count)}</span>}<ChevronDown size={16} /></summary>
    <div className="fb-stack">{children}</div>
  </details>
}

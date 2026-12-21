import React from 'react'
import { cn } from '../../lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'coral' | 'teal' | 'teal-light' | 'outline' | 'ghost' | 'secondary'
  size?: 'sm' | 'md' | 'lg'
  pill?: boolean
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'teal',
      size = 'md',
      pill = false,
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-heading font-semibold transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none select-none'

    const sizeStyles = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 h-8',
      md: 'text-sm px-4 py-2.5 gap-2 h-11',
      lg: 'text-base px-6 py-3.5 gap-2.5 h-12',
    }

    const variantStyles = {
      coral: 'bg-brand-coral hover:bg-brand-coral-hover text-white shadow-sm',
      teal: 'bg-brand-teal hover:bg-brand-teal-hover text-white shadow-sm',
      'teal-light': 'bg-brand-teal-soft text-brand-teal hover:bg-[#d8edeb]',
      outline: 'bg-white hover:bg-brand-canvas text-brand-dark border border-brand-border shadow-xs',
      ghost: 'bg-transparent hover:bg-brand-canvas text-brand-muted hover:text-brand-dark',
      secondary: 'bg-[#F0EDED] hover:bg-[#E5E2E0] text-brand-dark',
    }

    const radiusStyle = pill ? 'rounded-full' : 'rounded-xl'

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, sizeStyles[size], variantStyles[variant], radiusStyle, className)}
        {...props}
      >
        {isLoading ? (
          <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </button>
    )
  }
)

Button.displayName = 'Button'

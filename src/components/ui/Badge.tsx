import React from 'react'
import { cn } from '../../lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'teal' | 'coral' | 'neutral' | 'outline' | 'warning' | 'success'
  size?: 'sm' | 'md'
  icon?: React.ReactNode
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'teal',
  size = 'sm',
  icon,
  children,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center font-heading font-semibold rounded-full tracking-wide select-none'

  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1 leading-tight',
    md: 'text-xs px-3 py-1 gap-1.5 leading-normal',
  }

  const variantStyles = {
    teal: 'bg-brand-teal-soft text-brand-teal border border-brand-teal/15',
    coral: 'bg-brand-coral-soft text-brand-coral border border-brand-coral/20',
    neutral: 'bg-white text-brand-muted border border-brand-border shadow-xs',
    outline: 'bg-transparent text-brand-dark border border-brand-border',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  }

  return (
    <span className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)} {...props}>
      {icon}
      <span>{children}</span>
    </span>
  )
}

import React from 'react'
import { cn } from '../../lib/utils'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean
}

export const Card: React.FC<CardProps> = ({
  className,
  hoverEffect = false,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        'bg-white border border-brand-border rounded-2xl p-4 shadow-subtle',
        hoverEffect && 'transition-all duration-200 hover:border-brand-teal/40 hover:shadow-hover cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

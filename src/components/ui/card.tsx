import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'outlined'
}

const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    const variants = {
      default: 'bg-white rounded-lg shadow-sm border border-gray-200',
      elevated: 'bg-white rounded-lg shadow-lg border border-gray-200',
      outlined: 'bg-white rounded-lg border border-gray-200',
    }

    return (
      <div ref={ref} className={cn(variants[variant], className)} {...props} />
    )
  }
)

Card.displayName = 'Card'

export { Card }

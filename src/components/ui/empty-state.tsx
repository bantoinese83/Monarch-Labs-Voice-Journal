import { HTMLAttributes, forwardRef, ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, icon, title, description, action, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('text-center py-12', className)} {...props}>
        {icon && (
          <div className='w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4'>
            {icon}
          </div>
        )}
        <h3 className='text-lg font-semibold text-gray-900 mb-2'>
          {title}
        </h3>
        {description && (
          <p className='text-gray-900 mb-4 font-medium'>{description}</p>
        )}
        {action}
      </div>
    )
  }
)
EmptyState.displayName = 'EmptyState'

export { EmptyState }

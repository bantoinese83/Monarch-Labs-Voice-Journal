'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { X, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConfirmationDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'warning' | 'info'
  isLoading?: boolean
}

export function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
}: ConfirmationDialogProps) {
  if (!isOpen) return null

  const handleConfirm = () => {
    onConfirm()
  }

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: 'text-red-500',
          button: 'bg-red-500 hover:bg-red-600 text-white',
          border: 'border-red-200 dark:border-red-800',
        }
      case 'warning':
        return {
          icon: 'text-yellow-500',
          button: 'bg-yellow-500 hover:bg-yellow-600 text-white',
          border: 'border-yellow-200 dark:border-yellow-800',
        }
      case 'info':
        return {
          icon: 'text-gray-600',
          button: 'bg-gray-800 hover:bg-gray-900 text-white',
          border: 'border-gray-200',
        }
      default:
        return {
          icon: 'text-red-500',
          button: 'bg-red-500 hover:bg-red-600 text-white',
          border: 'border-red-200 dark:border-red-800',
        }
    }
  }

  const styles = getVariantStyles()

  return (
    <div
      className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'
      onClick={handleBackdropClick}
    >
      <Card
        className={cn(
          'w-full max-w-md bg-white border shadow-xl',
          styles.border
        )}
      >
        <div className='p-6'>
          {/* Header */}
          <div className='flex items-start justify-between mb-4'>
            <div className='flex items-center gap-3'>
              <AlertTriangle className={cn('w-6 h-6', styles.icon)} />
              <h3 className='text-lg font-semibold text-gray-900'>
                {title}
              </h3>
            </div>
            <Button
              variant='ghost'
              size='sm'
              onClick={onClose}
              disabled={isLoading}
              className='text-gray-400 hover:text-gray-600'
            >
              <X className='w-5 h-5' />
            </Button>
          </div>

          {/* Content */}
          <div className='mb-6'>
            <p className='text-gray-600 leading-relaxed'>
              {description}
            </p>
          </div>

          {/* Actions */}
          <div className='flex gap-3 justify-end'>
            <Button
              variant='ghost'
              onClick={onClose}
              disabled={isLoading}
              className='text-gray-600 hover:text-gray-800'
            >
              {cancelText}
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isLoading}
              className={cn(
                'min-w-[100px]',
                styles.button,
                isLoading && 'opacity-50 cursor-not-allowed'
              )}
            >
              {isLoading ? (
                <div className='flex items-center gap-2'>
                  <div className='w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin' />
                  Processing...
                </div>
              ) : (
                confirmText
              )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

'use client'

import React, { Component, ErrorInfo, ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { errorLogger, ErrorType, ErrorSeverity } from '@/lib/error-logger'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, errorInfo: ErrorInfo) => void
}

interface State {
  hasError: boolean
  error?: Error
  errorInfo?: ErrorInfo
  errorId?: string
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    this.setState({ error, errorInfo, errorId })

    // Log error with enhanced context
    errorLogger.logError(
      errorLogger.createError(
        error.message,
        ErrorType.UNKNOWN,
        ErrorSeverity.HIGH,
        {
          code: 'REACT_ERROR_BOUNDARY',
          context: {
            componentStack: errorInfo.componentStack,
            errorBoundary: this.constructor.name,
            errorId,
          },
        }
      ),
      {
        additionalContext: {
          errorBoundary: this.constructor.name,
          componentStack: errorInfo.componentStack,
        },
      }
    )

    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo)
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined, errorInfo: undefined, errorId: undefined })
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className='min-h-screen bg-gray-50 flex items-center justify-center p-4'>
          <div className='max-w-md w-full'>
            <Alert variant='error'>
              <AlertDescription>
                <div className='space-y-4'>
                  <div>
                    <h1 className='text-lg font-semibold mb-2'>
                      Something went wrong
                    </h1>
                    <p className='text-sm mb-4'>
                      We encountered an unexpected error. This has been logged and
                      we&apos;ll look into it.
                    </p>
                    {this.state.errorId && (
                      <p className='text-xs text-gray-500 font-mono'>
                        Error ID: {this.state.errorId}
                      </p>
                    )}
                  </div>
                  
                  <div className='space-y-2'>
                    <Button
                      onClick={this.handleReset}
                      variant='primary'
                      size='sm'
                      className='w-full'
                    >
                      Try again
                    </Button>
                    <Button
                      onClick={this.handleReload}
                      variant='ghost'
                      size='sm'
                      className='w-full'
                    >
                      Reload page
                    </Button>
                  </div>

                  {process.env.NODE_ENV === 'development' && this.state.error && (
                    <details className='mt-4'>
                      <summary className='cursor-pointer text-sm font-medium'>
                        Error Details (Development)
                      </summary>
                      <div className='mt-2 space-y-2'>
                        <pre className='text-xs bg-gray-100 p-2 rounded overflow-auto'>
                          {this.state.error.message}
                          {this.state.error.stack && `\n\n${this.state.error.stack}`}
                        </pre>
                        {this.state.errorInfo && (
                          <pre className='text-xs bg-gray-100 p-2 rounded overflow-auto'>
                            {this.state.errorInfo.componentStack}
                          </pre>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Hook for functional components to report errors
export function useErrorHandler() {
  return (error: Error, context?: Record<string, any>) => {
    errorLogger.logError(
      errorLogger.createError(
        error.message,
        ErrorType.UNKNOWN,
        ErrorSeverity.MEDIUM,
        { context }
      ),
      { additionalContext: context }
    )
  }
}

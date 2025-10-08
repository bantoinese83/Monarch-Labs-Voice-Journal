'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error('Global error:', error)
  }, [error])

  return (
    <html>
      <body>
        <div className='min-h-screen bg-gray-50 flex items-center justify-center p-4'>
          <div className='max-w-md w-full'>
            <Alert variant='error'>
              <AlertDescription>
                <h1 className='text-lg font-semibold mb-2'>
                  Something went wrong!
                </h1>
                <p className='text-sm mb-4'>
                  We encountered an unexpected error. This has been logged and
                  we&apos;ll look into it.
                </p>
                <div className='space-y-2'>
                  <Button
                    onClick={reset}
                    variant='primary'
                    size='sm'
                    className='w-full'
                  >
                    Try again
                  </Button>
                  <Button
                    onClick={() => (window.location.href = '/')}
                    variant='ghost'
                    size='sm'
                    className='w-full'
                  >
                    Go to homepage
                  </Button>
                </div>
                {process.env.NODE_ENV === 'development' && (
                  <details className='mt-4'>
                    <summary className='cursor-pointer text-sm font-medium'>
                      Error Details (Development)
                    </summary>
                    <pre className='mt-2 text-xs bg-gray-100 p-2 rounded overflow-auto'>
                      {error.message}
                      {error.stack && `\n\n${error.stack}`}
                    </pre>
                  </details>
                )}
              </AlertDescription>
            </Alert>
          </div>
        </div>
      </body>
    </html>
  )
}

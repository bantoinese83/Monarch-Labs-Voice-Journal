import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/components/auth/auth-provider'
import { Analytics } from '@vercel/analytics/react'

export const metadata: Metadata = {
  title: 'Monarch Labs Voice Journal - Transform Spoken Thoughts into Insights',
  description:
    'A powerful, intuitive web app by Monarch Labs that turns spoken reflections into structured daily insights. Record voice notes, get AI-powered transcriptions and summaries.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Monarch Labs Voice Journal',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#3B82F6',
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang='en'>
      <body className='antialiased'>
        <AuthProvider>
          {children}
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  )
}

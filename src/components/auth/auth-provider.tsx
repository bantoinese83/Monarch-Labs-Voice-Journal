'use client'

import { createContext, useContext, useEffect, ReactNode } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'
import { errorLogger, ErrorType, ErrorSeverity } from '@/lib/error-logger'
import { useCrossTabSync } from '@/hooks/use-cross-tab-sync'
import { User } from '@supabase/supabase-js'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signUp: (email: string, password: string, name?: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
  updateUser: (updates: Partial<User>) => void
  clearError: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const authStore = useAuthStore()
  const { refreshUser, clearError, setUnauthenticated } = authStore
  
  // Enable cross-tab synchronization
  useCrossTabSync()

  useEffect(() => {
    let isInitialized = false
    let isInitializing = false

    // Initialize auth state
    const initializeAuth = async () => {
      if (isInitialized || isInitializing) {
        return
      }
      isInitializing = true

      try {
        // Check for existing session
        const { data: { session } } = await supabase.auth.getSession()
        
        if (session?.user) {
          // User is already signed in
          await refreshUser()
        } else {
          // No session, user is not authenticated
          setUnauthenticated()
        }
        isInitialized = true
      } catch (error) {
        errorLogger.logError(
          errorLogger.createError(
            error instanceof Error ? error.message : 'Unknown error',
            ErrorType.AUTHENTICATION,
            ErrorSeverity.HIGH,
            { code: 'AUTH_INITIALIZATION_FAILED' }
          )
        )
        // Set unauthenticated state on error
        setUnauthenticated()
        isInitialized = true
      } finally {
        isInitializing = false
      }
    }

    initializeAuth()

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // Prevent multiple simultaneous auth state changes
        if (isInitializing) {
          return
        }
        
        try {
          if (event === 'SIGNED_IN' && session?.user) {
            await refreshUser()
          } else if (event === 'SIGNED_OUT') {
            // User signed out, set unauthenticated state
            setUnauthenticated()
          } else if (event === 'TOKEN_REFRESHED' && session?.user && !isInitializing) {
            // Only refresh if we're not already initializing
            await refreshUser()
          }
        } catch (error) {
          errorLogger.logError(
            errorLogger.createError(
              error instanceof Error ? error.message : 'Unknown error',
              ErrorType.AUTHENTICATION,
              ErrorSeverity.MEDIUM,
              { code: 'AUTH_STATE_CHANGE_FAILED', context: { event } }
            )
          )
        }
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, []) // Remove authStore from dependencies to prevent infinite loop

  return (
    <AuthContext.Provider value={authStore}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

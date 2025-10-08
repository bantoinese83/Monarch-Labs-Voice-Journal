import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import { errorLogger, ErrorType, ErrorSeverity } from '@/lib/error-logger'
import { User } from '@supabase/supabase-js'

interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  error: string | null
}

interface AuthActions {
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signUp: (email: string, password: string, name?: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
  updateUser: (updates: Partial<User>) => Promise<void>
  clearError: () => void
  refreshUser: () => Promise<void>
  setUnauthenticated: () => void
}

type AuthStore = AuthState & AuthActions

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      isLoading: false,
      isAuthenticated: false,
      error: null,

      // Actions
      signIn: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          })

          if (error) {
            errorLogger.logError(
              errorLogger.createError(
                error.message,
                ErrorType.AUTHENTICATION,
                ErrorSeverity.MEDIUM,
                { code: 'SIGN_IN_FAILED', context: { email } }
              )
            )
            set({ error: error.message, isLoading: false })
            return { success: false, error: error.message }
          }

          if (data.user) {
            set({ 
              user: data.user, 
              isAuthenticated: true, 
              isLoading: false, 
              error: null 
            })

            errorLogger.logInfo('User signed in successfully', { userId: data.user.id })
            return { success: true }
          }

          set({ error: 'Sign in failed', isLoading: false })
          return { success: false, error: 'Sign in failed' }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errorLogger.logError(
            errorLogger.createError(
              errorMessage,
              ErrorType.AUTHENTICATION,
              ErrorSeverity.HIGH,
              { code: 'SIGN_IN_EXCEPTION', context: { email } }
            )
          )
          set({ error: errorMessage, isLoading: false })
          return { success: false, error: errorMessage }
        }
      },

      signUp: async (email: string, password: string, name?: string) => {
        set({ isLoading: true, error: null })
        
        try {
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                name: name || email.split('@')[0],
              },
            },
          })

          if (error) {
            errorLogger.logError(
              errorLogger.createError(
                error.message,
                ErrorType.AUTHENTICATION,
                ErrorSeverity.MEDIUM,
                { code: 'SIGN_UP_FAILED', context: { email } }
              )
            )
            set({ error: error.message, isLoading: false })
            return { success: false, error: error.message }
          }

          if (data.user) {
            set({ 
              user: data.user, 
              isAuthenticated: true, 
              isLoading: false, 
              error: null 
            })

            errorLogger.logInfo('User signed up successfully', { userId: data.user.id })
            return { success: true }
          }

          set({ error: 'Sign up failed', isLoading: false })
          return { success: false, error: 'Sign up failed' }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errorLogger.logError(
            errorLogger.createError(
              errorMessage,
              ErrorType.AUTHENTICATION,
              ErrorSeverity.HIGH,
              { code: 'SIGN_UP_EXCEPTION', context: { email } }
            )
          )
          set({ error: errorMessage, isLoading: false })
          return { success: false, error: errorMessage }
        }
      },

      signOut: async () => {
        set({ isLoading: true })
        
        try {
          const { error } = await supabase.auth.signOut()
          
          if (error) {
            errorLogger.logError(
              errorLogger.createError(
                error.message,
                ErrorType.AUTHENTICATION,
                ErrorSeverity.MEDIUM,
                { code: 'SIGN_OUT_FAILED' }
              )
            )
          }

          set({ 
            user: null, 
            isAuthenticated: false, 
            isLoading: false, 
            error: null 
          })

          errorLogger.logInfo('User signed out successfully')
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errorLogger.logError(
            errorLogger.createError(
              errorMessage,
              ErrorType.AUTHENTICATION,
              ErrorSeverity.HIGH,
              { code: 'SIGN_OUT_EXCEPTION' }
            )
          )
          set({ error: errorMessage, isLoading: false })
        }
      },


      updateUser: async (updates: Partial<User>) => {
        const { user } = get()
        if (!user) return

        set({ isLoading: true })
        
        try {
          const updatedUser = { ...user, ...updates }
          
          // Update in Supabase
          const { error } = await supabase.auth.updateUser({
            data: {
              user_metadata: {
                name: updatedUser.user_metadata?.name,
                avatar_url: updatedUser.user_metadata?.avatar_url,
              },
            },
          })

          if (error) {
            errorLogger.logError(
              errorLogger.createError(
                error.message,
                ErrorType.AUTHENTICATION,
                ErrorSeverity.MEDIUM,
                { code: 'UPDATE_USER_FAILED', context: { userId: user.id } }
              )
            )
            set({ error: error.message, isLoading: false })
            return
          }

          set({ user: updatedUser, isLoading: false, error: null })
          errorLogger.logInfo('User updated successfully', { userId: user.id })
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errorLogger.logError(
            errorLogger.createError(
              errorMessage,
              ErrorType.AUTHENTICATION,
              ErrorSeverity.HIGH,
              { code: 'UPDATE_USER_EXCEPTION', context: { userId: user.id } }
            )
          )
          set({ error: errorMessage, isLoading: false })
        }
      },

      clearError: () => {
        set({ error: null })
      },

      setUnauthenticated: () => {
        set({ 
          user: null, 
          isAuthenticated: false, 
          isLoading: false, 
          error: null 
        })
      },

      refreshUser: async () => {
        set({ isLoading: true })
        
        try {
          const { data: { user: authUser } } = await supabase.auth.getUser()
          
          if (authUser) {
            set({ 
              user: authUser, 
              isAuthenticated: true, 
              isLoading: false, 
              error: null 
            })
          } else {
            // No authenticated user
            set({ 
              user: null, 
              isAuthenticated: false, 
              isLoading: false, 
              error: null 
            })
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errorLogger.logError(
            errorLogger.createError(
              errorMessage,
              ErrorType.AUTHENTICATION,
              ErrorSeverity.HIGH,
              { code: 'REFRESH_USER_EXCEPTION' }
            )
          )
          set({ 
            user: null, 
            isAuthenticated: false, 
            isLoading: false, 
            error: errorMessage 
          })
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

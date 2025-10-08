'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { supabase } from '@/lib/supabase'

export function useCrossTabSync() {
  const { refreshUser, setUnauthenticated } = useAuthStore()

  useEffect(() => {
    let isRefreshing = false

    // Listen for storage events (cross-tab communication)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'supabase.auth.token' && !isRefreshing && !document.hidden) {
        // Only refresh if the tab is visible to avoid unnecessary loading states
        isRefreshing = true
        refreshUser().finally(() => {
          isRefreshing = false
        })
      }
    }

    // Handle visibility change to refresh auth when tab becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden && !isRefreshing) {
        // Only refresh if we don't have a current user (to avoid unnecessary loading)
        const { user, isLoading } = useAuthStore.getState()
        if (!user && !isLoading) {
          isRefreshing = true
          refreshUser().finally(() => {
            isRefreshing = false
          })
        }
      }
    }

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // Only refresh if the tab is visible and not already refreshing
        if (!document.hidden && !isRefreshing) {
          isRefreshing = true
          try {
            if (event === 'SIGNED_IN' && session?.user) {
              await refreshUser()
            } else if (event === 'SIGNED_OUT') {
              setUnauthenticated()
            } else if (event === 'TOKEN_REFRESHED' && session?.user) {
              await refreshUser()
            }
          } finally {
            isRefreshing = false
          }
        }
      }
    )

    // Listen for storage events and visibility changes
    window.addEventListener('storage', handleStorageChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('storage', handleStorageChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshUser, setUnauthenticated])
}

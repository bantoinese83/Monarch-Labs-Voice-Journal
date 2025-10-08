import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface AppState {
  theme: 'light' | 'dark' | 'system'
  sidebarOpen: boolean
  mobileSidebarOpen: boolean
  isOnline: boolean
  lastSyncTime: string | null
  notifications: Notification[]
  settings: {
    autoSave: boolean
    autoSync: boolean
    audioQuality: 'low' | 'medium' | 'high'
    transcriptionLanguage: string
    enableAnalytics: boolean
    enableOfflineMode: boolean
  }
}

interface Notification {
  id: string
  type: 'info' | 'success' | 'warning' | 'error'
  title: string
  message: string
  timestamp: string
  read: boolean
  action?: {
    label: string
    onClick: () => void
  }
}

interface AppActions {
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  setSidebarOpen: (open: boolean) => void
  setMobileSidebarOpen: (open: boolean) => void
  setOnlineStatus: (online: boolean) => void
  setLastSyncTime: (time: string | null) => void
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void
  removeNotification: (id: string) => void
  markNotificationAsRead: (id: string) => void
  clearNotifications: () => void
  updateSettings: (settings: Partial<AppState['settings']>) => void
  resetSettings: () => void
}

type AppStore = AppState & AppActions

const defaultSettings: AppState['settings'] = {
  autoSave: true,
  autoSync: true,
  audioQuality: 'medium',
  transcriptionLanguage: 'en',
  enableAnalytics: true,
  enableOfflineMode: true,
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // Initial state
      theme: 'system',
      sidebarOpen: true,
      mobileSidebarOpen: false,
      isOnline: true,
      lastSyncTime: null,
      notifications: [],
      settings: defaultSettings,

      // Actions
      setTheme: (theme) => {
        set({ theme })
        
        // Apply theme to document
        if (typeof window !== 'undefined') {
          const root = document.documentElement
          if (theme === 'dark') {
            root.classList.add('dark')
          } else if (theme === 'light') {
            root.classList.remove('dark')
          } else {
            // System theme
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
            if (prefersDark) {
              root.classList.add('dark')
            } else {
              root.classList.remove('dark')
            }
          }
        }
      },

      setSidebarOpen: (open) => {
        set({ sidebarOpen: open })
      },

      setMobileSidebarOpen: (open) => {
        set({ mobileSidebarOpen: open })
      },

      setOnlineStatus: (online) => {
        const { isOnline } = get()
        set({ isOnline: online })
        
        // Add notification when status changes
        if (isOnline !== online) {
          get().addNotification({
            type: online ? 'success' : 'warning',
            title: online ? 'Back online' : 'Offline mode',
            message: online 
              ? 'Your connection has been restored' 
              : 'You are now in offline mode. Changes will sync when you reconnect.',
          })
        }
      },

      setLastSyncTime: (time) => {
        set({ lastSyncTime: time })
      },

      addNotification: (notification) => {
        const { notifications } = get()
        const newNotification: Notification = {
          ...notification,
          id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
          read: false,
        }
        
        set({ 
          notifications: [newNotification, ...notifications].slice(0, 50) // Keep only last 50
        })
      },

      removeNotification: (id) => {
        const { notifications } = get()
        set({ 
          notifications: notifications.filter(notification => notification.id !== id)
        })
      },

      markNotificationAsRead: (id) => {
        const { notifications } = get()
        set({
          notifications: notifications.map(notification =>
            notification.id === id ? { ...notification, read: true } : notification
          )
        })
      },

      clearNotifications: () => {
        set({ notifications: [] })
      },

      updateSettings: (newSettings) => {
        const { settings } = get()
        set({ 
          settings: { ...settings, ...newSettings }
        })
      },

      resetSettings: () => {
        set({ settings: defaultSettings })
      },
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        sidebarOpen: state.sidebarOpen,
        settings: state.settings,
      }),
    }
  )
)

// Selectors for computed values
export const useUnreadNotifications = () => {
  return useAppStore(state => 
    state.notifications.filter(notification => !notification.read)
  )
}

export const useNotificationCount = () => {
  return useAppStore(state => 
    state.notifications.filter(notification => !notification.read).length
  )
}

export const useEffectiveTheme = () => {
  const { theme } = useAppStore()
  
  if (theme === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  
  return theme
}

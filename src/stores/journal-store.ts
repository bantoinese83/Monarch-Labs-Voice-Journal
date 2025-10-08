import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { JournalEntry } from '@/lib/supabase'
import { errorLogger, ErrorType, ErrorSeverity } from '@/lib/error-logger'

interface JournalState {
  entries: JournalEntry[]
  isLoading: boolean
  error: string | null
  lastFetched: string | null
  searchQuery: string
  selectedEntryId: string | null
  expandedEntryIds: Set<string>
  isOffline: boolean
  pendingEntries: JournalEntry[]
}

interface JournalActions {
  setEntries: (entries: JournalEntry[]) => void
  addEntry: (entry: JournalEntry) => void
  updateEntry: (id: string, updates: Partial<JournalEntry>) => void
  deleteEntry: (id: string) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setSearchQuery: (query: string) => void
  setSelectedEntry: (id: string | null) => void
  toggleExpandedEntry: (id: string) => void
  setOfflineMode: (offline: boolean) => void
  addPendingEntry: (entry: JournalEntry) => void
  removePendingEntry: (id: string) => void
  clearPendingEntries: () => void
  refreshEntries: () => void
  clearError: () => void
}

type JournalStore = JournalState & JournalActions

export const useJournalStore = create<JournalStore>()(
  persist(
    (set, get) => ({
      // Initial state
      entries: [],
      isLoading: false,
      error: null,
      lastFetched: null,
      searchQuery: '',
      selectedEntryId: null,
      expandedEntryIds: new Set(),
      isOffline: false,
      pendingEntries: [],

      // Actions
      setEntries: (entries: JournalEntry[]) => {
        set({ 
          entries: entries.sort((a, b) => 
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ),
          lastFetched: new Date().toISOString(),
          error: null
        })
      },

      addEntry: (entry: JournalEntry) => {
        const { entries } = get()
        const updatedEntries = [entry, ...entries].sort((a, b) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        set({ entries: updatedEntries, error: null })
        
        errorLogger.logInfo('Journal entry added', { entryId: entry.id })
      },

      updateEntry: (id: string, updates: Partial<JournalEntry>) => {
        const { entries } = get()
        const updatedEntries = entries.map(entry =>
          entry.id === id ? { ...entry, ...updates, updated_at: new Date().toISOString() } : entry
        )
        set({ entries: updatedEntries, error: null })
        
        errorLogger.logInfo('Journal entry updated', { entryId: id })
      },

      deleteEntry: (id: string) => {
        const { entries } = get()
        const updatedEntries = entries.filter(entry => entry.id !== id)
        set({ entries: updatedEntries, error: null })
        
        // Remove from expanded entries if it was expanded
        const { expandedEntryIds } = get()
        const newExpandedIds = new Set(expandedEntryIds)
        newExpandedIds.delete(id)
        set({ expandedEntryIds: newExpandedIds })
        
        errorLogger.logInfo('Journal entry deleted', { entryId: id })
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },

      setError: (error: string | null) => {
        set({ error })
        if (error) {
          errorLogger.logError(
            errorLogger.createError(
              error,
              ErrorType.DATABASE,
              ErrorSeverity.MEDIUM,
              { code: 'JOURNAL_STORE_ERROR' }
            )
          )
        }
      },

      setSearchQuery: (query: string) => {
        set({ searchQuery: query })
      },

      setSelectedEntry: (id: string | null) => {
        set({ selectedEntryId: id })
      },

      toggleExpandedEntry: (id: string) => {
        const { expandedEntryIds } = get()
        const newExpandedIds = new Set(expandedEntryIds)
        
        if (newExpandedIds.has(id)) {
          newExpandedIds.delete(id)
        } else {
          newExpandedIds.add(id)
        }
        
        set({ expandedEntryIds: newExpandedIds })
      },

      setOfflineMode: (offline: boolean) => {
        set({ isOffline: offline })
        errorLogger.logInfo(`Journal store ${offline ? 'entered' : 'exited'} offline mode`)
      },

      addPendingEntry: (entry: JournalEntry) => {
        const { pendingEntries } = get()
        set({ 
          pendingEntries: [...pendingEntries, entry],
          error: null
        })
        
        errorLogger.logInfo('Entry added to pending queue', { entryId: entry.id })
      },

      removePendingEntry: (id: string) => {
        const { pendingEntries } = get()
        set({ 
          pendingEntries: pendingEntries.filter(entry => entry.id !== id),
          error: null
        })
        
        errorLogger.logInfo('Entry removed from pending queue', { entryId: id })
      },

      clearPendingEntries: () => {
        set({ pendingEntries: [] })
        errorLogger.logInfo('Pending entries cleared')
      },

      refreshEntries: () => {
        set({ 
          lastFetched: null,
          error: null
        })
      },

      clearError: () => {
        set({ error: null })
      },
    }),
    {
      name: 'journal-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        entries: state.entries,
        lastFetched: state.lastFetched,
        searchQuery: state.searchQuery,
        selectedEntryId: state.selectedEntryId,
        expandedEntryIds: Array.from(state.expandedEntryIds),
        isOffline: state.isOffline,
        pendingEntries: state.pendingEntries,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Convert expandedEntryIds back to Set
          state.expandedEntryIds = new Set(state.expandedEntryIds as unknown as string[])
        }
      },
    }
  )
)

// Selectors for computed values
export const useFilteredEntries = () => {
  const { entries, searchQuery } = useJournalStore()
  
  if (!searchQuery.trim()) return entries
  
  return entries.filter(entry =>
    entry.transcript.toLowerCase().includes(searchQuery.toLowerCase()) ||
    entry.summary.some(bullet =>
      bullet.toLowerCase().includes(searchQuery.toLowerCase())
    )
  )
}

export const useEntryById = (id: string) => {
  return useJournalStore(state => 
    state.entries.find(entry => entry.id === id)
  )
}

export const useEntryStats = () => {
  const { entries, pendingEntries } = useJournalStore()
  
  return {
    totalEntries: entries.length,
    pendingEntries: pendingEntries.length,
    totalAudioSize: entries.reduce((sum, entry) => sum + (entry.audio_size || 0), 0),
    totalTranscriptLength: entries.reduce((sum, entry) => sum + entry.transcript.length, 0),
    averageEntryLength: entries.length > 0 
      ? entries.reduce((sum, entry) => sum + entry.transcript.length, 0) / entries.length 
      : 0,
  }
}

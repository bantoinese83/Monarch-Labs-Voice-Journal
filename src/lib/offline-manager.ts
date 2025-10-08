import { errorLogger, ErrorType, ErrorSeverity } from './error-logger'
import { JournalEntry } from './supabase'

interface OfflineData {
  entries: JournalEntry[]
  lastSyncTime: string | null
  pendingOperations: PendingOperation[]
  version: number
}

interface PendingOperation {
  id: string
  type: 'create' | 'update' | 'delete'
  data: JournalEntry | Partial<JournalEntry>
  timestamp: string
  retryCount: number
}

class OfflineManager {
  private static instance: OfflineManager
  private dbName = 'voice-journal-offline'
  private version = 1
  private db: IDBDatabase | null = null
  private isOnline = navigator.onLine

  private constructor() {
    this.setupEventListeners()
  }

  public static getInstance(): OfflineManager {
    if (!OfflineManager.instance) {
      OfflineManager.instance = new OfflineManager()
    }
    return OfflineManager.instance
  }

  // Initialize IndexedDB
  public async initialize(): Promise<void> {
    try {
      this.db = await this.openDatabase()
      errorLogger.logInfo('Offline manager initialized successfully')
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.HIGH,
          { code: 'OFFLINE_MANAGER_INIT_FAILED' }
        )
      )
      throw error
    }
  }

  // Open IndexedDB database
  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version)

      request.onerror = () => {
        reject(new Error('Failed to open IndexedDB'))
      }

      request.onsuccess = () => {
        resolve(request.result)
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // Create object stores
        if (!db.objectStoreNames.contains('entries')) {
          const entriesStore = db.createObjectStore('entries', { keyPath: 'id' })
          entriesStore.createIndex('created_at', 'created_at', { unique: false })
          entriesStore.createIndex('user_id', 'user_id', { unique: false })
        }

        if (!db.objectStoreNames.contains('pending_operations')) {
          const operationsStore = db.createObjectStore('pending_operations', { keyPath: 'id' })
          operationsStore.createIndex('timestamp', 'timestamp', { unique: false })
          operationsStore.createIndex('type', 'type', { unique: false })
        }

        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata', { keyPath: 'key' })
        }
      }
    })
  }

  // Setup online/offline event listeners
  private setupEventListeners(): void {
    window.addEventListener('online', () => {
      this.isOnline = true
      this.syncPendingOperations()
      errorLogger.logInfo('Connection restored, syncing pending operations')
    })

    window.addEventListener('offline', () => {
      this.isOnline = false
      errorLogger.logInfo('Connection lost, entering offline mode')
    })
  }

  // Save entries to offline storage
  public async saveEntries(entries: JournalEntry[]): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized')
    }

    try {
      const transaction = this.db.transaction(['entries'], 'readwrite')
      const store = transaction.objectStore('entries')

      // Clear existing entries
      await this.clearStore(store)

      // Save new entries
      for (const entry of entries) {
        await this.putInStore(store, entry)
      }

      // Update last sync time
      await this.updateMetadata('lastSyncTime', new Date().toISOString())

      errorLogger.logInfo(`Saved ${entries.length} entries to offline storage`)
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'SAVE_ENTRIES_OFFLINE_FAILED' }
        )
      )
      throw error
    }
  }

  // Load entries from offline storage
  public async loadEntries(): Promise<JournalEntry[]> {
    if (!this.db) {
      throw new Error('Database not initialized')
    }

    try {
      const transaction = this.db.transaction(['entries'], 'readonly')
      const store = transaction.objectStore('entries')
      const entries = await this.getAllFromStore(store)

      errorLogger.logInfo(`Loaded ${entries.length} entries from offline storage`)
      return entries
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'LOAD_ENTRIES_OFFLINE_FAILED' }
        )
      )
      return []
    }
  }

  // Add pending operation
  public async addPendingOperation(operation: Omit<PendingOperation, 'id' | 'timestamp' | 'retryCount'>): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized')
    }

    try {
      const pendingOp: PendingOperation = {
        ...operation,
        id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date().toISOString(),
        retryCount: 0,
      }

      const transaction = this.db.transaction(['pending_operations'], 'readwrite')
      const store = transaction.objectStore('pending_operations')
      await this.putInStore(store, pendingOp)

      errorLogger.logInfo('Added pending operation', { operationId: pendingOp.id, type: operation.type })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'ADD_PENDING_OPERATION_FAILED' }
        )
      )
      throw error
    }
  }

  // Get pending operations
  public async getPendingOperations(): Promise<PendingOperation[]> {
    if (!this.db) {
      return []
    }

    try {
      const transaction = this.db.transaction(['pending_operations'], 'readonly')
      const store = transaction.objectStore('pending_operations')
      const operations = await this.getAllFromStore(store)

      return operations.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'GET_PENDING_OPERATIONS_FAILED' }
        )
      )
      return []
    }
  }

  // Remove pending operation
  public async removePendingOperation(operationId: string): Promise<void> {
    if (!this.db) {
      return
    }

    try {
      const transaction = this.db.transaction(['pending_operations'], 'readwrite')
      const store = transaction.objectStore('pending_operations')
      await this.deleteFromStore(store, operationId)

      errorLogger.logInfo('Removed pending operation', { operationId })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.LOW,
          { code: 'REMOVE_PENDING_OPERATION_FAILED' }
        )
      )
    }
  }

  // Sync pending operations when online
  public async syncPendingOperations(): Promise<void> {
    if (!this.isOnline || !this.db) {
      return
    }

    try {
      const operations = await this.getPendingOperations()
      let successCount = 0
      let failureCount = 0

      for (const operation of operations) {
        try {
          // Here you would implement the actual sync logic
          // For now, we'll just simulate success
          await this.simulateSyncOperation(operation)
          await this.removePendingOperation(operation.id)
          successCount++
        } catch (error) {
          // Increment retry count
          operation.retryCount++
          
          if (operation.retryCount >= 3) {
            // Remove operation after 3 failed attempts
            await this.removePendingOperation(operation.id)
            errorLogger.logError(
              errorLogger.createError(
                `Operation failed after 3 retries: ${operation.type}`,
                ErrorType.DATABASE,
                ErrorSeverity.MEDIUM,
                { code: 'SYNC_OPERATION_MAX_RETRIES', context: { operationId: operation.id } }
              )
            )
          } else {
            // Update retry count
            const transaction = this.db!.transaction(['pending_operations'], 'readwrite')
            const store = transaction.objectStore('pending_operations')
            await this.putInStore(store, operation)
          }
          
          failureCount++
        }
      }

      if (successCount > 0 || failureCount > 0) {
        errorLogger.logInfo('Sync completed', { successCount, failureCount })
      }
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'SYNC_PENDING_OPERATIONS_FAILED' }
        )
      )
    }
  }

  // Simulate sync operation (replace with actual API calls)
  private async simulateSyncOperation(operation: PendingOperation): Promise<void> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Simulate occasional failures
    if (Math.random() < 0.1) {
      throw new Error('Simulated network error')
    }
  }

  // Update metadata
  private async updateMetadata(key: string, value: any): Promise<void> {
    if (!this.db) return

    try {
      const transaction = this.db.transaction(['metadata'], 'readwrite')
      const store = transaction.objectStore('metadata')
      await this.putInStore(store, { key, value })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.LOW,
          { code: 'UPDATE_METADATA_FAILED' }
        )
      )
    }
  }

  // Get metadata
  public async getMetadata(key: string): Promise<any> {
    if (!this.db) return null

    try {
      const transaction = this.db.transaction(['metadata'], 'readonly')
      const store = transaction.objectStore('metadata')
      const result = await this.getFromStore(store, key)
      return result?.value || null
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.LOW,
          { code: 'GET_METADATA_FAILED' }
        )
      )
      return null
    }
  }

  // Check if offline data exists
  public async hasOfflineData(): Promise<boolean> {
    const entries = await this.loadEntries()
    return entries.length > 0
  }

  // Clear all offline data
  public async clearOfflineData(): Promise<void> {
    if (!this.db) return

    try {
      const transaction = this.db.transaction(['entries', 'pending_operations', 'metadata'], 'readwrite')
      
      await this.clearStore(transaction.objectStore('entries'))
      await this.clearStore(transaction.objectStore('pending_operations'))
      await this.clearStore(transaction.objectStore('metadata'))

      errorLogger.logInfo('Cleared all offline data')
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'CLEAR_OFFLINE_DATA_FAILED' }
        )
      )
      throw error
    }
  }

  // Get offline status
  public isOfflineMode(): boolean {
    return !this.isOnline
  }

  // Helper methods for IndexedDB operations
  private putInStore(store: IDBObjectStore, data: any): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = store.put(data)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  private getFromStore(store: IDBObjectStore, key: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const request = store.get(key)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  private getAllFromStore(store: IDBObjectStore): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const request = store.getAll()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  private deleteFromStore(store: IDBObjectStore, key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = store.delete(key)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  private clearStore(store: IDBObjectStore): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = store.clear()
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }
}

// Export singleton instance
export const offlineManager = OfflineManager.getInstance()
export type { PendingOperation }

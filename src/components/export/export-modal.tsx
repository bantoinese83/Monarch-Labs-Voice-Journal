'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { exportManager, ExportOptions, defaultExportOptions } from '@/lib/export-manager'
import { useJournalStore } from '@/stores/journal-store'
import { X, Download, FileText, FileSpreadsheet, FileJson, FileImage, Lock } from 'lucide-react'
import { useAuth } from '@/components/auth/auth-provider'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [options, setOptions] = useState<ExportOptions>(defaultExportOptions)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const { entries } = useJournalStore()

  const handleExport = async () => {
    if (entries.length === 0) {
      setError('No entries to export')
      return
    }

    setIsExporting(true)
    setError(null)

    try {
      const { blob, filename } = await exportManager.exportEntries(entries, options)
      exportManager.downloadFile(blob, filename)
      onClose()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Export failed'
      setError(errorMessage)
      console.error('Export failed:', err)
    } finally {
      setIsExporting(false)
    }
  }

  const handleClose = () => {
    setError(null)
    setOptions(defaultExportOptions)
    onClose()
  }

  const formatOptions = [
    { value: 'json', label: 'JSON', icon: FileJson, description: 'Structured data format' },
    { value: 'csv', label: 'CSV', icon: FileSpreadsheet, description: 'Spreadsheet format' },
    { value: 'txt', label: 'Text', icon: FileText, description: 'Plain text format' },
    { value: 'pdf', label: 'PDF', icon: FileImage, description: 'Document format' },
  ]

  // Don't render if not authenticated
  if (!isAuthenticated) {
    return null
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl bg-white border border-gray-200 shadow-xl max-h-[90vh] overflow-hidden">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 flex-shrink-0">
            <h2 className="text-xl font-semibold text-gray-900">
              Export Journal Entries
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Export Statistics */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-medium text-gray-900 mb-2">Export Summary</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Total Entries:</span>
                  <span className="ml-2 font-medium">{entries.length}</span>
                </div>
                <div>
                  <span className="text-gray-600">Total Size:</span>
                  <span className="ml-2 font-medium">
                    {exportManager.getExportStats(entries).totalAudioSize > 0
                      ? `${Math.round(exportManager.getExportStats(entries).totalAudioSize / 1024 / 1024)} MB`
                      : 'N/A'
                    }
                  </span>
                </div>
              </div>
            </div>

            {/* Format Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Export Format
              </label>
              <div className="grid grid-cols-2 gap-3">
                {formatOptions.map((format) => {
                  const Icon = format.icon
                  return (
                    <button
                      key={format.value}
                      onClick={() => setOptions({ ...options, format: format.value as any })}
                      className={`p-3 border rounded-lg text-left transition-colors ${
                        options.format === format.value
                          ? 'border-gray-800 bg-gray-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="w-4 h-4" />
                        <span className="font-medium">{format.label}</span>
                      </div>
                      <p className="text-xs text-gray-600">{format.description}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Export Options */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-700">Export Options</h3>
              
              <div className="space-y-3">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={options.includeAudio}
                    onChange={(e) => setOptions({ ...options, includeAudio: e.target.checked })}
                    className="rounded border-gray-300"
                  />
                  <div>
                    <span className="text-sm font-medium text-gray-700">Include Audio URLs</span>
                    <p className="text-xs text-gray-500">Include links to audio files in export</p>
                  </div>
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={options.includeMetadata}
                    onChange={(e) => setOptions({ ...options, includeMetadata: e.target.checked })}
                    className="rounded border-gray-300"
                  />
                  <div>
                    <span className="text-sm font-medium text-gray-700">Include Metadata</span>
                    <p className="text-xs text-gray-500">Include file sizes, durations, and processing status</p>
                  </div>
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={options.compress}
                    onChange={(e) => setOptions({ ...options, compress: e.target.checked })}
                    className="rounded border-gray-300"
                  />
                  <div>
                    <span className="text-sm font-medium text-gray-700">Compress Export</span>
                    <p className="text-xs text-gray-500">Reduce file size (when available)</p>
                  </div>
                </label>
              </div>
            </div>

            {/* Error Display */}
            {error && (
              <Alert variant="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-6 border-t border-gray-200 flex-shrink-0">
            <div className="text-sm text-gray-500">
              {entries.length} entries will be exported
            </div>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                onClick={handleClose}
                disabled={isExporting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleExport}
                disabled={isExporting || entries.length === 0}
                className="flex items-center gap-2"
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Export
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}

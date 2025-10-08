import { JournalEntry } from './supabase'
import { errorLogger, ErrorType, ErrorSeverity } from './error-logger'

export interface ExportOptions {
  format: 'json' | 'csv' | 'txt' | 'pdf'
  includeAudio: boolean
  dateRange?: {
    start: string
    end: string
  }
  includeMetadata: boolean
  compress: boolean
}

export interface ExportData {
  entries: JournalEntry[]
  metadata: {
    exportDate: string
    totalEntries: number
    dateRange?: {
      start: string
      end: string
    }
    totalAudioSize: number
    totalTranscriptLength: number
  }
}

class ExportManager {
  private static instance: ExportManager

  private constructor() {}

  public static getInstance(): ExportManager {
    if (!ExportManager.instance) {
      ExportManager.instance = new ExportManager()
    }
    return ExportManager.instance
  }

  // Export entries to JSON
  public async exportToJSON(entries: JournalEntry[], options: ExportOptions): Promise<Blob> {
    try {
      const exportData = this.prepareExportData(entries, options)
      const jsonString = JSON.stringify(exportData, null, 2)
      
      const blob = new Blob([jsonString], { type: 'application/json' })
      errorLogger.logInfo('Exported data to JSON', { entryCount: entries.length })
      
      return blob
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'EXPORT_JSON_FAILED' }
        )
      )
      throw error
    }
  }

  // Export entries to CSV
  public async exportToCSV(entries: JournalEntry[], options: ExportOptions): Promise<Blob> {
    try {
      const csvRows: string[] = []
      
      // Headers
      const headers = [
        'Date',
        'Time',
        'Transcript',
        'Summary',
        'Audio URL',
        'Audio Size (bytes)',
        'Audio Duration (seconds)',
        'Processing Status'
      ]
      csvRows.push(headers.join(','))
      
      // Data rows
      for (const entry of entries) {
        const row = [
          this.escapeCsvValue(new Date(entry.created_at).toLocaleDateString()),
          this.escapeCsvValue(new Date(entry.created_at).toLocaleTimeString()),
          this.escapeCsvValue(entry.transcript),
          this.escapeCsvValue(entry.summary.join('; ')),
          this.escapeCsvValue(entry.audio_url),
          entry.audio_size?.toString() || '',
          entry.audio_duration?.toString() || '',
          this.escapeCsvValue(entry.processing_status || '')
        ]
        csvRows.push(row.join(','))
      }
      
      const csvString = csvRows.join('\n')
      const blob = new Blob([csvString], { type: 'text/csv' })
      
      errorLogger.logInfo('Exported data to CSV', { entryCount: entries.length })
      return blob
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'EXPORT_CSV_FAILED' }
        )
      )
      throw error
    }
  }

  // Export entries to TXT
  public async exportToTXT(entries: JournalEntry[], options: ExportOptions): Promise<Blob> {
    try {
      let txtContent = 'VOICE JOURNAL EXPORT\n'
      txtContent += '===================\n\n'
      txtContent += `Export Date: ${new Date().toLocaleString()}\n`
      txtContent += `Total Entries: ${entries.length}\n\n`
      
      if (options.dateRange) {
        txtContent += `Date Range: ${options.dateRange.start} to ${options.dateRange.end}\n\n`
      }
      
      txtContent += '='.repeat(50) + '\n\n'
      
      for (const entry of entries) {
        txtContent += `ENTRY ${entries.indexOf(entry) + 1}\n`
        txtContent += '-'.repeat(20) + '\n'
        txtContent += `Date: ${new Date(entry.created_at).toLocaleString()}\n`
        
        if (options.includeMetadata) {
          txtContent += `Audio Size: ${this.formatBytes(entry.audio_size || 0)}\n`
          txtContent += `Duration: ${entry.audio_duration ? `${entry.audio_duration}s` : 'Unknown'}\n`
          txtContent += `Status: ${entry.processing_status || 'Unknown'}\n`
        }
        
        txtContent += '\nTRANSCRIPT:\n'
        txtContent += entry.transcript + '\n\n'
        
        txtContent += 'SUMMARY:\n'
        for (const bullet of entry.summary) {
          txtContent += `• ${bullet}\n`
        }
        
        if (options.includeAudio) {
          txtContent += `\nAUDIO: ${entry.audio_url}\n`
        }
        
        txtContent += '\n' + '='.repeat(50) + '\n\n'
      }
      
      const blob = new Blob([txtContent], { type: 'text/plain' })
      
      errorLogger.logInfo('Exported data to TXT', { entryCount: entries.length })
      return blob
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'EXPORT_TXT_FAILED' }
        )
      )
      throw error
    }
  }

  // Export entries to PDF (simplified version)
  public async exportToPDF(entries: JournalEntry[], options: ExportOptions): Promise<Blob> {
    try {
      // For a full PDF implementation, you would use a library like jsPDF
      // This is a simplified version that creates an HTML document
      const htmlContent = this.generatePDFHTML(entries, options)
      const blob = new Blob([htmlContent], { type: 'text/html' })
      
      errorLogger.logInfo('Exported data to PDF (HTML)', { entryCount: entries.length })
      return blob
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'EXPORT_PDF_FAILED' }
        )
      )
      throw error
    }
  }

  // Main export function
  public async exportEntries(
    entries: JournalEntry[], 
    options: ExportOptions
  ): Promise<{ blob: Blob; filename: string }> {
    try {
      let blob: Blob
      let filename: string

      const timestamp = new Date().toISOString().split('T')[0]
      const baseFilename = `voice-journal-export-${timestamp}`

      switch (options.format) {
        case 'json':
          blob = await this.exportToJSON(entries, options)
          filename = `${baseFilename}.json`
          break
        case 'csv':
          blob = await this.exportToCSV(entries, options)
          filename = `${baseFilename}.csv`
          break
        case 'txt':
          blob = await this.exportToTXT(entries, options)
          filename = `${baseFilename}.txt`
          break
        case 'pdf':
          blob = await this.exportToPDF(entries, options)
          filename = `${baseFilename}.html` // Simplified PDF as HTML
          break
        default:
          throw new Error(`Unsupported export format: ${options.format}`)
      }

      if (options.compress && blob.size > 1024) {
        // Simple compression simulation (in real implementation, use a compression library)
        errorLogger.logInfo('Compression requested but not implemented in this version')
      }

      return { blob, filename }
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.HIGH,
          { code: 'EXPORT_ENTRIES_FAILED' }
        )
      )
      throw error
    }
  }

  // Download exported file
  public downloadFile(blob: Blob, filename: string): void {
    try {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      errorLogger.logInfo('File downloaded successfully', { filename })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'DOWNLOAD_FILE_FAILED' }
        )
      )
      throw error
    }
  }

  // Prepare export data with metadata
  private prepareExportData(entries: JournalEntry[], options: ExportOptions): ExportData {
    const totalAudioSize = entries.reduce((sum, entry) => sum + (entry.audio_size || 0), 0)
    const totalTranscriptLength = entries.reduce((sum, entry) => sum + entry.transcript.length, 0)

    return {
      entries: options.includeAudio ? entries : entries.map(entry => ({
        ...entry,
        audio_url: options.includeAudio ? entry.audio_url : ''
      })),
      metadata: {
        exportDate: new Date().toISOString(),
        totalEntries: entries.length,
        dateRange: options.dateRange,
        totalAudioSize,
        totalTranscriptLength
      }
    }
  }

  // Generate HTML for PDF export
  private generatePDFHTML(entries: JournalEntry[], options: ExportOptions): string {
    let html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Voice Journal Export</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; margin-bottom: 30px; }
          .entry { margin-bottom: 30px; page-break-inside: avoid; }
          .entry-header { font-weight: bold; margin-bottom: 10px; }
          .transcript { margin: 10px 0; line-height: 1.6; }
          .summary { margin: 10px 0; }
          .summary ul { margin: 5px 0; padding-left: 20px; }
          .metadata { font-size: 12px; color: #666; margin-top: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Voice Journal Export</h1>
          <p>Export Date: ${new Date().toLocaleString()}</p>
          <p>Total Entries: ${entries.length}</p>
        </div>
    `

    for (const entry of entries) {
      html += `
        <div class="entry">
          <div class="entry-header">
            Entry ${entries.indexOf(entry) + 1} - ${new Date(entry.created_at).toLocaleString()}
          </div>
          <div class="transcript">
            <strong>Transcript:</strong><br>
            ${entry.transcript}
          </div>
          <div class="summary">
            <strong>Summary:</strong>
            <ul>
              ${entry.summary.map(bullet => `<li>${bullet}</li>`).join('')}
            </ul>
          </div>
          ${options.includeMetadata ? `
            <div class="metadata">
              Audio Size: ${this.formatBytes(entry.audio_size || 0)} | 
              Duration: ${entry.audio_duration ? `${entry.audio_duration}s` : 'Unknown'} | 
              Status: ${entry.processing_status || 'Unknown'}
            </div>
          ` : ''}
        </div>
      `
    }

    html += `
      </body>
      </html>
    `

    return html
  }

  // Escape CSV values
  private escapeCsvValue(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  }

  // Format bytes to human readable string
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // Get export statistics
  public getExportStats(entries: JournalEntry[]): {
    totalEntries: number
    totalAudioSize: number
    totalTranscriptLength: number
    averageEntryLength: number
    dateRange: { start: string; end: string } | null
  } {
    const totalAudioSize = entries.reduce((sum, entry) => sum + (entry.audio_size || 0), 0)
    const totalTranscriptLength = entries.reduce((sum, entry) => sum + entry.transcript.length, 0)
    const averageEntryLength = entries.length > 0 ? totalTranscriptLength / entries.length : 0

    const dates = entries.map(entry => new Date(entry.created_at)).sort()
    const dateRange = dates.length > 0 ? {
      start: dates[0].toISOString().split('T')[0],
      end: dates[dates.length - 1].toISOString().split('T')[0]
    } : null

    return {
      totalEntries: entries.length,
      totalAudioSize,
      totalTranscriptLength,
      averageEntryLength,
      dateRange
    }
  }
}

// Export singleton instance
export const exportManager = ExportManager.getInstance()

// Default export options
export const defaultExportOptions: ExportOptions = {
  format: 'json',
  includeAudio: false,
  includeMetadata: true,
  compress: false,
}

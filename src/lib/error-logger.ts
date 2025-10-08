import pino from 'pino'
import { env } from './env'

// Enhanced logger configuration
const logger = pino({
  level: env?.NODE_ENV === 'development' ? 'debug' : 'info',
  formatters: {
    level: (label) => ({ level: label }),
    bindings: (bindings) => ({
      pid: bindings.pid,
      hostname: bindings.hostname,
      nodeVersion: process.version,
    }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      'token',
      'apiKey',
      'secret',
    ],
    censor: '[REDACTED]',
  },
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      headers: req.headers,
      remoteAddress: req.remoteAddress,
    }),
    res: (res) => ({
      statusCode: res.statusCode,
      headers: res.headers,
    }),
    err: pino.stdSerializers.err,
  },
})

// Error types for better categorization
export enum ErrorType {
  VALIDATION = 'validation',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  NOT_FOUND = 'not_found',
  RATE_LIMIT = 'rate_limit',
  EXTERNAL_API = 'external_api',
  DATABASE = 'database',
  FILE_UPLOAD = 'file_upload',
  AUDIO_PROCESSING = 'audio_processing',
  UNKNOWN = 'unknown',
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

// Enhanced error interface
export interface AppError extends Error {
  type: ErrorType
  severity: ErrorSeverity
  code?: string
  statusCode?: number
  context?: Record<string, any>
  userId?: string
  requestId?: string
  timestamp?: string
}

// Error logger class
export class ErrorLogger {
  private static instance: ErrorLogger
  private logger: pino.Logger

  private constructor() {
    this.logger = logger
  }

  public static getInstance(): ErrorLogger {
    if (!ErrorLogger.instance) {
      ErrorLogger.instance = new ErrorLogger()
    }
    return ErrorLogger.instance
  }

  // Log error with context
  public logError(
    error: AppError | Error,
    context: {
      userId?: string
      requestId?: string
      additionalContext?: Record<string, any>
    } = {}
  ): void {
    const errorData = this.formatError(error, context)
    
    if (error instanceof Error && 'severity' in error) {
      const appError = error as AppError
      this.logger[this.getLogLevel(appError.severity)](errorData, appError.message)
    } else {
      this.logger.error(errorData, error.message)
    }

    // Send to external service in production
    if (env?.NODE_ENV === 'production') {
      this.sendToExternalService(errorData)
    }
  }

  // Log info with context
  public logInfo(
    message: string,
    context: Record<string, any> = {}
  ): void {
    this.logger.info(context, message)
  }

  // Log warning with context
  public logWarning(
    message: string,
    context: Record<string, any> = {}
  ): void {
    this.logger.warn(context, message)
  }

  // Log debug with context
  public logDebug(
    message: string,
    context: Record<string, any> = {}
  ): void {
    this.logger.debug(context, message)
  }

  // Create structured error
  public createError(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    options: {
      code?: string
      statusCode?: number
      context?: Record<string, any>
    } = {}
  ): AppError {
    const error = new Error(message) as AppError
    error.type = type
    error.severity = severity
    error.code = options.code
    error.statusCode = options.statusCode
    error.context = options.context
    error.timestamp = new Date().toISOString()
    return error
  }

  // Format error for logging
  private formatError(
    error: AppError | Error,
    context: {
      userId?: string
      requestId?: string
      additionalContext?: Record<string, any>
    }
  ): Record<string, any> {
    const baseError = {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      environment: env?.NODE_ENV || 'development',
      ...context,
    }

    if (error instanceof Error && 'type' in error) {
      const appError = error as AppError
      return {
        ...baseError,
        type: appError.type,
        severity: appError.severity,
        code: appError.code,
        statusCode: appError.statusCode,
        context: { ...appError.context, ...context.additionalContext },
      }
    }

    return baseError
  }

  // Get log level based on severity
  private getLogLevel(severity: ErrorSeverity): 'debug' | 'info' | 'warn' | 'error' {
    switch (severity) {
      case ErrorSeverity.LOW:
        return 'debug'
      case ErrorSeverity.MEDIUM:
        return 'info'
      case ErrorSeverity.HIGH:
        return 'warn'
      case ErrorSeverity.CRITICAL:
        return 'error'
      default:
        return 'error'
    }
  }

  // Send to external service (Sentry, LogRocket, etc.)
  private sendToExternalService(errorData: Record<string, any>): void {
    // TODO: Implement external service integration
    // For now, just log to console in production
    if (env?.NEXT_PUBLIC_SENTRY_DSN) {
      // Sentry integration would go here
      console.log('Sending to Sentry:', errorData)
    }
  }
}

// Export singleton instance
export const errorLogger = ErrorLogger.getInstance()

// Export convenience functions
export const logError = (error: AppError | Error, context?: any) =>
  errorLogger.logError(error, context)

export const logInfo = (message: string, context?: any) =>
  errorLogger.logInfo(message, context)

export const logWarning = (message: string, context?: any) =>
  errorLogger.logWarning(message, context)

export const logDebug = (message: string, context?: any) =>
  errorLogger.logDebug(message, context)

export const createError = (
  message: string,
  type?: ErrorType,
  severity?: ErrorSeverity,
  options?: any
) => errorLogger.createError(message, type, severity, options)

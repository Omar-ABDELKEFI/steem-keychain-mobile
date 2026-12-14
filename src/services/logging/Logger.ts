// SPDX-License-Identifier: MIT
// Copyright (c) 2024 Steem Keychain Contributors

/**
 * Structured logging service for Steem Keychain Mobile.
 *
 * Replaces all `console.*` calls with a centralized, environment-aware logger.
 * - **Development**: All log levels are printed to the console with structured context.
 * - **Production**: Only `warn` and `error` are active. `debug` and `info` are no-ops.
 *
 * @example
 * ```typescript
 * import { Logger } from '@/services/logging';
 *
 * Logger.debug('Fetching account', { username: 'alice' });
 * Logger.info('Transfer initiated', { amount: '10.000 STEEM', to: 'bob' });
 * Logger.warn('RPC node slow', { endpoint, responseTime: 3200 });
 * Logger.error('Transaction failed', error, { operation: 'transfer' });
 * ```
 *
 * @module services/logging/Logger
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

const IS_DEV = __DEV__;

/**
 * Formats an unknown error into a structured error object.
 * Handles Error instances, strings, and unknown types safely.
 */
function formatError(error: unknown): LogEntry['error'] | undefined {
  if (error === null || error === undefined) {
    return undefined;
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  if (typeof error === 'string') {
    return {
      name: 'Error',
      message: error,
    };
  }

  return {
    name: 'UnknownError',
    message:
      error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error',
  };
}

/**
 * Creates a structured log entry with timestamp and optional context.
 */
function createLogEntry(
  level: LogLevel,
  message: string,
  error?: unknown,
  context?: Record<string, unknown>,
): LogEntry {
  return {
    level,
    message,
    timestamp: new Date().toISOString(),
    context,
    error: formatError(error),
  };
}

/**
 * Outputs a log entry to the console with appropriate formatting.
 * In production, this is a no-op for debug and info levels.
 */
function output(entry: LogEntry): void {
  const prefix = `[${entry.level.toUpperCase()}] ${entry.timestamp}`;
  const contextStr = entry.context ? ` | ${JSON.stringify(entry.context)}` : '';
  const errorStr = entry.error ? ` | ERROR: ${entry.error.name}: ${entry.error.message}` : '';

  const formatted = `${prefix} ${entry.message}${contextStr}${errorStr}`;

  switch (entry.level) {
    case 'debug':
      // eslint-disable-next-line no-console -- Logger is the ONLY file allowed to use console
      console.debug(formatted);
      break;
    case 'info':
      // eslint-disable-next-line no-console -- Logger is the ONLY file allowed to use console
      console.info(formatted);
      break;
    case 'warn':
      // eslint-disable-next-line no-console -- Logger is the ONLY file allowed to use console
      console.warn(formatted);
      break;
    case 'error':
      // eslint-disable-next-line no-console -- Logger is the ONLY file allowed to use console
      console.error(formatted);
      if (entry.error?.stack) {
        // eslint-disable-next-line no-console -- Logger is the ONLY file allowed to use console
        console.error(entry.error.stack);
      }
      break;
  }
}

/**
 * Centralized logging service.
 * ALL logging in the application MUST go through this class.
 * Direct use of `console.*` is forbidden everywhere except inside this file.
 */
export class Logger {
  /**
   * Log a debug message. No-op in production.
   * Use for detailed development-time tracing.
   *
   * @param message - Human-readable description of the event
   * @param context - Optional structured data for the log entry
   */
  static debug(message: string, context?: Record<string, unknown>): void {
    if (!IS_DEV) {
      return;
    }
    output(createLogEntry('debug', message, undefined, context));
  }

  /**
   * Log an informational message. No-op in production.
   * Use for significant application events (user actions, state transitions).
   *
   * @param message - Human-readable description of the event
   * @param context - Optional structured data for the log entry
   */
  static info(message: string, context?: Record<string, unknown>): void {
    if (!IS_DEV) {
      return;
    }
    output(createLogEntry('info', message, undefined, context));
  }

  /**
   * Log a warning. Active in all environments.
   * Use for recoverable issues that deserve attention.
   *
   * @param message - Human-readable description of the warning
   * @param context - Optional structured data for the log entry
   */
  static warn(message: string, context?: Record<string, unknown>): void {
    output(createLogEntry('warn', message, undefined, context));
  }

  /**
   * Log an error. Active in all environments.
   * Use for unrecoverable failures, exceptions, and unexpected states.
   * In production, this would also send to crash reporting.
   *
   * @param message - Human-readable description of the error
   * @param error - The caught error (Error | string | unknown)
   * @param context - Optional structured data for the log entry
   */
  static error(message: string, error?: unknown, context?: Record<string, unknown>): void {
    output(createLogEntry('error', message, error, context));

    // Crash reporting integration point (e.g., Sentry, Firebase Crashlytics)
    // This is intentionally a no-op for open-source builds unless configured.
    // Example: Sentry.captureException(error, { extra: context });
  }
}

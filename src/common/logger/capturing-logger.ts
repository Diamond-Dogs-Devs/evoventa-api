import { ConsoleLogger, LoggerService, LogLevel } from '@nestjs/common';

export interface LogRecord {
  level: LogLevel;
  message: unknown;
  context?: string;
  optionalParams: readonly unknown[];
}

export class CapturingLogger implements LoggerService {
  private readonly consoleLogger = new ConsoleLogger();
  private readonly listeners = new Set<(record: LogRecord) => void>();

  subscribe(listener: (record: LogRecord) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.log(message, ...optionalParams);
    this.capture('log', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.error(message, ...optionalParams);
    this.capture('error', message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.warn(message, ...optionalParams);
    this.capture('warn', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.debug(message, ...optionalParams);
    this.capture('debug', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.verbose(message, ...optionalParams);
    this.capture('verbose', message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.consoleLogger.fatal(message, ...optionalParams);
    this.capture('fatal', message, optionalParams);
  }

  setLogLevels(levels: LogLevel[]): void {
    this.consoleLogger.setLogLevels(levels);
  }

  private capture(
    level: LogLevel,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    if (!this.consoleLogger.isLevelEnabled(level)) return;

    const context = optionalParams[optionalParams.length - 1];
    const record: LogRecord = {
      level,
      message,
      context: typeof context === 'string' ? context : undefined,
      optionalParams: [...optionalParams],
    };

    for (const listener of this.listeners) {
      try {
        listener(record);
      } catch {
        // A capture sink must not interrupt the application or its console logs.
      }
    }
  }
}

import { describe, expect, mock, test } from 'bun:test';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { CapturingLogger, LogRecord } from 'src/common/logger';

describe('CapturingLogger', () => {
  test('[OK] captures logs from existing Nest Logger instances with context', () => {
    const logger = new CapturingLogger();
    const records: LogRecord[] = [];
    const nestLogger = new Logger('OrdersService');
    logger.subscribe((record) => records.push(record));
    Logger.overrideLogger(logger);

    try {
      nestLogger.log('Order created');
      expect(records).toEqual([
        {
          level: 'log',
          message: 'Order created',
          context: 'OrdersService',
          optionalParams: ['OrdersService'],
        },
      ]);
    } finally {
      Logger.overrideLogger(new ConsoleLogger());
    }
  });

  test('[OK] captures error details and stops after unsubscribe', () => {
    const logger = new CapturingLogger();
    const listener = mock((_record: LogRecord) => {});
    const unsubscribe = logger.subscribe(listener);

    logger.error('Failed', 'error stack', 'OrdersService');
    expect(listener).toHaveBeenCalledWith({
      level: 'error',
      message: 'Failed',
      context: 'OrdersService',
      optionalParams: ['error stack', 'OrdersService'],
    });

    unsubscribe();
    logger.warn('Ignored');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('[ERROR] a failing listener does not block other listeners', () => {
    const logger = new CapturingLogger();
    const listener = mock((_record: LogRecord) => {});
    logger.subscribe(() => {
      throw new Error('Sink failed');
    });
    logger.subscribe(listener);

    expect(() => logger.log('Still logged')).not.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('[OK] respects configured log levels', () => {
    const logger = new CapturingLogger();
    const listener = mock((_record: LogRecord) => {});
    logger.subscribe(listener);
    logger.setLogLevels(['error']);

    logger.debug('Filtered');
    logger.error('Captured');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'Captured' }),
    );
  });

  test('[OK] captures verbose and fatal events', () => {
    const logger = new CapturingLogger();
    const listener = mock((_record: LogRecord) => {});
    logger.subscribe(listener);

    logger.verbose('Details', 'OrdersService');
    logger.fatal('Shutdown', 'OrdersService');

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener.mock.calls.map(([record]) => record.level)).toEqual([
      'verbose',
      'fatal',
    ]);
  });
});

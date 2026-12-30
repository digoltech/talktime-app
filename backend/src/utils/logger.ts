export type LogLevel = 'info' | 'warn' | 'error';

export type StructuredLogFields = Record<string, unknown>;

const emitLog = (level: LogLevel, event: string, fields: StructuredLogFields = {}) => {
  if (process.env.NODE_ENV === 'test' && process.env.ENABLE_TEST_LOGS !== 'true') {
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...fields,
  };

  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
};

export const logInfo = (event: string, fields?: StructuredLogFields) =>
  emitLog('info', event, fields);

export const logWarn = (event: string, fields?: StructuredLogFields) =>
  emitLog('warn', event, fields);

export const logError = (event: string, fields?: StructuredLogFields) =>
  emitLog('error', event, fields);

export type AppErrorCode =
  | 'NETWORK'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'RATE_LIMIT'
  | 'SERVER'
  | 'UNKNOWN';

export type AppError = {
  code: AppErrorCode;
  message: string;
  status?: number;
  rawMessage?: string;
  endpoint?: string;
};

export type ErrorContext = {
  endpoint?: string;
  action?: string;
};

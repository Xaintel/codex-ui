export type LogLevel = 'info' | 'warn' | 'error';

function sanitize(message: string): string {
  return message
    .replace(/(password=)([^&\s]+)/gi, '$1***')
    .replace(/(rtsp:\/\/[^:]+:)([^@]+)(@)/gi, '$1***$3')
    .replace(/("password"\s*:\s*")([^"]+)(")/gi, '$1***$3');
}

function log(level: LogLevel, message: string, payload?: unknown): void {
  const safeMessage = sanitize(message);
  const safePayload = payload
    ? JSON.stringify(payload, (_, value) => {
        if (typeof value === 'string' && /password|token|secret/i.test(value)) {
          return '***';
        }
        return value;
      })
    : '';

  // eslint-disable-next-line no-console
  console[level](`[${new Date().toISOString()}] [${level.toUpperCase()}] ${safeMessage} ${safePayload}`.trim());
}

export const logger = {
  info: (message: string, payload?: unknown) => log('info', message, payload),
  warn: (message: string, payload?: unknown) => log('warn', message, payload),
  error: (message: string, payload?: unknown) => log('error', message, payload)
};

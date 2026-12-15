import { type DestinationStream, pino } from 'pino';
import { serializeError } from './helpers.ts';
import type { Logger, LogLevel } from './types.ts';

const SECRET_FIELDS = [
  'password',
  'passwordHash',
  'token',
  'telegramBotToken',
  'apiKey',
  'headers.authorization',
  'headers.cookie',
];

const REDACT_PATHS = SECRET_FIELDS.flatMap((field) => [field, `*.${field}`]);

// The destination is for tests that need to read what was logged; the app logs to stdout.
export const createLogger = (level: LogLevel, destination?: DestinationStream): Logger =>
  pino(
    {
      level,
      redact: { paths: REDACT_PATHS, censor: '[redacted]' },
      serializers: { err: serializeError },
    },
    destination,
  );

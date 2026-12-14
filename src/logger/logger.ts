import { pino } from 'pino';
import type { Logger, LogLevel } from './types.ts';

export const createLogger = (level: LogLevel): Logger => pino({ level });

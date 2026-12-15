import { Writable } from 'node:stream';
import { createLogger } from '../logger.ts';

export type LogEntry = Record<string, unknown> & { level: number; msg: string };

export const LEVELS = { debug: 20, info: 30, warn: 40, error: 50 };

// A real logger whose output is kept in memory, so tests can read what was logged.
export const createCaptureLogger = () => {
  const entries: LogEntry[] = [];
  const destination = new Writable({
    write(chunk, _encoding, done) {
      entries.push(JSON.parse(String(chunk)) as LogEntry);
      done();
    },
  });
  return { logger: createLogger('debug', destination), entries };
};

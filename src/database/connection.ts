import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Database } from './types.ts';

export const openDatabase = (path: string): Database => {
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  // SQLite ignores foreign keys unless enabled per connection.
  // synchronous = NORMAL is safe with WAL: a crash may lose the last commits but never corrupts the file.
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);
  return database;
};

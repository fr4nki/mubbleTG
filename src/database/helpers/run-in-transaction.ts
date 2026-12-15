import type { Database } from '../types.ts';

export const runInTransaction = <T>(database: Database, fn: () => T): T => {
  database.exec('BEGIN');
  try {
    const result = fn();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
};

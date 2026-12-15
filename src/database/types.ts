export type { DatabaseSync as Database } from 'node:sqlite';

export type Migration = {
  version: number;
  name: string;
  sql: string;
};

import { readdirSync, readFileSync } from 'node:fs';
import type { Migration } from '../types.ts';

const MIGRATION_FILE_NAME = /^(\d{3})-[a-z0-9-]+\.sql$/;

// Versions are positional (001 → user_version 1), so a gap or duplicate would skip or reapply a migration.
export const loadMigrations = (directory: URL): Migration[] => {
  const migrations = readdirSync(directory)
    .filter((file) => file.endsWith('.sql'))
    .map((file) => {
      const match = MIGRATION_FILE_NAME.exec(file);
      if (!match) throw new Error(`Invalid migration file name: ${file}`);
      return {
        version: Number(match[1]),
        name: file,
        sql: readFileSync(new URL(file, directory), 'utf8'),
      };
    })
    .sort((a, b) => a.version - b.version);

  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(
        `Migrations must be numbered from 001 without gaps or duplicates: ${migration.name}`,
      );
    }
  });

  return migrations;
};

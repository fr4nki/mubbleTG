import type { Admin, AdminRow } from './types.ts';

export const toAdmin = (row: AdminRow): Admin => ({
  username: row.username,
  passwordHash: row.password_hash,
  isEnv: row.is_env === 1,
  createdAt: row.created_at,
});

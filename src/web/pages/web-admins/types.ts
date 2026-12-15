import type { AdminSummary } from '../../../auth/index.ts';

export type WebAdminsPageState = {
  admins: AdminSummary[];
  currentUsername: string | undefined;
  authEnabled: boolean;
  notice?: string;
  error?: string;
  createForm?: { username: string; error: string };
  passwordForm?: { username: string; error: string };
};

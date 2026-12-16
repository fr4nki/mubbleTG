import type { AdminSummary } from '../../../auth/index.ts';
import type { HeaderOptions } from '../../layout/index.ts';

export type WebAdminsPageState = {
  admins: AdminSummary[];
  header: HeaderOptions;
  authEnabled: boolean;
  notice?: string;
  error?: string;
  createForm?: { username: string; error: string };
  passwordForm?: { username: string; error: string };
};

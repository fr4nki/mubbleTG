import type { AdminActionResult } from '../../../auth/index.ts';

const FAILURES: Record<Extract<AdminActionResult, { ok: false }>['reason'], string> = {
  exists: 'This username is already taken',
  'not-found': 'This admin no longer exists',
  'main-admin': 'The main admin is managed via environment variables',
  self: 'You cannot delete yourself',
};

export const describeAdminFailure = (reason: keyof typeof FAILURES): string => FAILURES[reason];

export const noticeFromQuery = (query: Record<string, string | undefined>): string | undefined => {
  switch (query.notice) {
    case 'admin-created':
      return `Web admin ${query.username ?? ''} added`;
    case 'admin-removed':
      return `Web admin ${query.username ?? ''} removed`;
    case 'password-changed':
      return `Password for ${query.username ?? ''} changed`;
    default:
      return undefined;
  }
};

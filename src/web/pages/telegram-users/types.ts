import type { TelegramUser } from '../../../database/index.ts';
import type { SendMessageResult } from '../../../telegram/index.ts';
import type { HeaderOptions } from '../../layout/index.ts';

export type Notice =
  'user-added' | 'user-renamed' | 'user-removed' | 'user-allowed' | 'user-blocked';

export type NotifyOutcome =
  'sent' | 'no-token' | Extract<SendMessageResult, { ok: false }>['reason'];

export type TelegramUsersPageState = {
  // In every status: the page splits them into access requests and users.
  users: TelegramUser[];
  header: HeaderOptions;
  notice?: string;
  error?: string;
  createForm?: { telegramId: string; name: string; error: string };
  renameForm?: { telegramId: number; name: string; error: string };
  // The Allow dialog of an access request, back with an error in the name.
  allowForm?: { telegramId: number; name: string; error: string };
};

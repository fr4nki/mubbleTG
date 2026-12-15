import type { TelegramUser } from '../../../database/index.ts';
import type { SendMessageResult } from '../../../telegram/index.ts';

export type Notice = 'user-added' | 'user-renamed' | 'user-removed';

export type NotifyOutcome =
  'sent' | 'no-token' | Extract<SendMessageResult, { ok: false }>['reason'];

export type TelegramUsersPageState = {
  users: TelegramUser[];
  currentUsername: string | undefined;
  notice?: string;
  error?: string;
  createForm?: { telegramId: string; name: string; error: string };
  renameForm?: { telegramId: number; name: string; error: string };
};

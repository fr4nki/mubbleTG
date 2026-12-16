import { BOT_TEXTS } from '../../../telegram/index.ts';
import type { TelegramUsersPageDependencies } from '../../types.ts';
import type { Notice, NotifyOutcome } from './types.ts';

export const parseTelegramId = (value: string): number | undefined =>
  /^\d{1,16}$/.test(value) ? Number(value) : undefined;

export const noticeUrl = (notice: Notice, name: string, notified?: NotifyOutcome): string =>
  `/telegram-users?${new URLSearchParams({ notice, name, ...(notified && { notified }) })}`;

const ADDED_SUFFIXES: Record<NotifyOutcome, string> = {
  sent: ' and notified in Telegram',
  'not-started': ". They haven't started the bot yet, so they weren't notified",
  'no-token': ". The bot token isn't set, so they weren't notified",
  unreachable: ', but the notification failed: Telegram is unreachable',
  'invalid-token': ', but the notification failed: the bot token was rejected',
};

const addedSuffix = (notified: string | undefined): string =>
  notified !== undefined && Object.hasOwn(ADDED_SUFFIXES, notified)
    ? ADDED_SUFFIXES[notified as NotifyOutcome]
    : '';

export const noticeFromQuery = (query: Record<string, string | undefined>): string | undefined => {
  const name = query.name ?? '';
  switch (query.notice) {
    case 'user-added':
      return `Telegram user ${name} added${addedSuffix(query.notified)}`;
    case 'user-renamed':
      return `Telegram user renamed to ${name}`;
    case 'user-removed':
      return `Telegram user ${name} removed`;
    case 'user-allowed':
      return `Telegram user ${name} allowed${addedSuffix(query.notified)}`;
    case 'user-blocked':
      return `Telegram user ${name} blocked: the bot ignores them now`;
    default:
      return undefined;
  }
};

export const notifyAccessGranted = async (
  { settings, sendMessage }: Pick<TelegramUsersPageDependencies, 'settings' | 'sendMessage'>,
  telegramId: number,
): Promise<NotifyOutcome> => {
  const token = settings.get().telegramBotToken;
  if (!token) return 'no-token';
  const result = await sendMessage(token, telegramId, BOT_TEXTS.accessGranted);
  return result.ok ? 'sent' : result.reason;
};

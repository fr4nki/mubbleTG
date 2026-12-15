import type { Settings } from '../../../database/index.ts';
import type { BotInfoResult } from '../../../telegram/index.ts';
import type { TorrentClientSettings } from '../../../torrent-client/index.ts';
import type { SettingsPageDependencies } from '../../types.ts';
import { describeTorrentClientError } from '../helpers.ts';
import { CLIENT_LABELS } from './constants.ts';
import type { ConnectionStatus, SettingsPageState } from './types.ts';

const BOT_ERRORS: Record<Extract<BotInfoResult, { ok: false }>['reason'], string> = {
  invalid: 'Telegram rejected the token',
  unreachable: 'Could not reach Telegram',
};

export const maskToken = (token: string): string => `${token.split(':', 1)[0]}:…${token.slice(-4)}`;

export const describeBotError = (reason: keyof typeof BOT_ERRORS): string => BOT_ERRORS[reason];

// The stored password is reused only for the same login, so it is never sent on behalf of another user.
export const toTorrentClientSettings = (
  form: { type: string; url: string; username: string; password: string },
  current: TorrentClientSettings | undefined,
) => ({
  type: form.type,
  url: form.url,
  ...(form.username && {
    username: form.username,
    password: form.password || (current?.username === form.username ? current.password : undefined),
  }),
});

export const stateFromSettings = ({
  telegramBotToken,
  torrentClient,
}: Settings): SettingsPageState => ({
  telegram: { tokenMask: telegramBotToken && maskToken(telegramBotToken) },
  torrentClient: {
    savedUrl: torrentClient?.url,
    values: {
      type: torrentClient?.type ?? 'transmission',
      url: torrentClient?.url ?? '',
      username: torrentClient?.username ?? '',
    },
    hasPassword: Boolean(torrentClient?.password),
  },
});

export const noticeFromQuery = (query: Record<string, string | undefined>): string | undefined => {
  switch (query.notice) {
    case 'telegram-saved':
      return `Token saved · @${query.bot ?? ''}`;
    case 'telegram-deleted':
      return 'Token deleted';
    case 'torrent-client-saved': {
      const label = CLIENT_LABELS[query.client as TorrentClientSettings['type']] ?? query.client;
      return `Torrent client saved · ${label} ${query.version ?? ''}`.trim();
    }
    default:
      return undefined;
  }
};

export const telegramStatus = async (
  token: string | undefined,
  getBotInfo: SettingsPageDependencies['getBotInfo'],
): Promise<ConnectionStatus> => {
  if (!token) return { state: 'not-configured' };
  const bot = await getBotInfo(token);
  return bot.ok
    ? { state: 'connected', details: `@${bot.username}` }
    : { state: 'error', message: describeBotError(bot.reason) };
};

export const torrentClientStatus = async (
  client: TorrentClientSettings | undefined,
  checkTorrentClient: SettingsPageDependencies['checkTorrentClient'],
): Promise<ConnectionStatus> => {
  if (!client) return { state: 'not-configured' };
  try {
    const info = await checkTorrentClient(client);
    return { state: 'connected', details: `${CLIENT_LABELS[client.type]} ${info.version}` };
  } catch (error) {
    return { state: 'error', message: describeTorrentClientError(error) };
  }
};

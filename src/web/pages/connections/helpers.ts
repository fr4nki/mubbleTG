import type { Settings } from '../../../database/index.ts';
import type { BotInfoResult } from '../../../telegram/index.ts';
import {
  MIN_CLIENT_VERSIONS,
  type TorrentClientSettings,
  type TorrentClientType,
} from '../../../torrent-client/index.ts';
import type { ConnectionsPageDependencies } from '../../types.ts';
import { describeTorrentClientError } from '../helpers.ts';
import { CLIENT_LABELS, CLIENT_URL_EXAMPLES } from './constants.ts';
import type { ConnectionStatus, ConnectionsPageState, TorrentClientForm } from './types.ts';

const BOT_ERRORS: Record<Extract<BotInfoResult, { ok: false }>['reason'], string> = {
  invalid: 'Telegram rejected the token',
  unreachable: 'Could not reach Telegram',
};

export const maskToken = (token: string): string => `${token.split(':', 1)[0]}:…${token.slice(-4)}`;

export const describeBotError = (reason: keyof typeof BOT_ERRORS): string => BOT_ERRORS[reason];

export const clientRequirement = (type: TorrentClientType): string =>
  `${CLIENT_LABELS[type]} ${MIN_CLIENT_VERSIONS[type]} or newer`;

export const invalidUrlError = (type: TorrentClientType): string =>
  `Enter the full URL, e.g. ${CLIENT_URL_EXAMPLES[type]}`;

const withLogin = (
  form: TorrentClientForm,
  current: { username?: string; password?: string } | undefined,
) =>
  form.username
    ? {
        username: form.username,
        password:
          form.password || (current?.username === form.username ? current.password : undefined),
      }
    : {};

// An empty secret field keeps the stored secret, but never sends it anywhere new: a password only
// to the same client with the same login, an API key or Deluge's password only to the same URL.
export const toTorrentClientSettings = (
  form: TorrentClientForm,
  current: TorrentClientSettings | undefined,
) => {
  const { url } = form;
  switch (form.type) {
    case 'transmission':
      return {
        type: form.type,
        url,
        ...withLogin(form, current?.type === form.type ? current : undefined),
      };
    case 'qbittorrent': {
      const same = current?.type === form.type ? current : undefined;
      const keptKey = !form.username && same?.url === url ? same.apiKey : undefined;
      const apiKey = form.apiKey || keptKey;
      // With an API key the login isn't used, so it isn't kept either.
      return apiKey
        ? { type: form.type, url, apiKey }
        : { type: form.type, url, ...withLogin(form, same) };
    }
    case 'deluge': {
      const same = current?.type === form.type && current.url === url ? current : undefined;
      return { type: form.type, url, password: form.password || same?.password };
    }
  }
};

export const stateFromSettings = ({
  telegramBotToken,
  torrentClient,
}: Settings): ConnectionsPageState => ({
  telegram: { tokenMask: telegramBotToken && maskToken(telegramBotToken) },
  torrentClient: {
    savedUrl: torrentClient?.url,
    values: {
      type: torrentClient?.type ?? 'transmission',
      url: torrentClient?.url ?? '',
      username: (torrentClient && 'username' in torrentClient && torrentClient.username) || '',
    },
    hasPassword: Boolean(torrentClient?.password),
    hasApiKey: torrentClient?.type === 'qbittorrent' && Boolean(torrentClient.apiKey),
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
  getBotInfo: ConnectionsPageDependencies['getBotInfo'],
): Promise<ConnectionStatus> => {
  if (!token) return { state: 'not-configured' };
  const bot = await getBotInfo(token);
  return bot.ok
    ? { state: 'connected', details: `@${bot.username}` }
    : { state: 'error', message: describeBotError(bot.reason) };
};

export const torrentClientStatus = async (
  client: TorrentClientSettings | undefined,
  checkTorrentClient: ConnectionsPageDependencies['checkTorrentClient'],
): Promise<ConnectionStatus> => {
  if (!client) return { state: 'not-configured' };
  try {
    const info = await checkTorrentClient(client);
    return { state: 'connected', details: `${CLIENT_LABELS[client.type]} ${info.version}` };
  } catch (error) {
    return { state: 'error', message: describeTorrentClientError(error) };
  }
};

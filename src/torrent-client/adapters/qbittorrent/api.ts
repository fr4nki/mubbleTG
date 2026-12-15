import type { z } from 'zod';
import { TorrentClientError } from '../../errors.ts';
import { REQUEST_TIMEOUT_MS } from '../constants.ts';
import { sessionCookie } from '../helpers/index.ts';
import type { QbittorrentSettings, RequestBody } from './types.ts';

const describeDenied = (settings: QbittorrentSettings): string => {
  if (settings.apiKey) return 'qBittorrent rejected the API key (API keys need qBittorrent 5.2+)';
  if (settings.username) return 'qBittorrent rejected the username or password';
  return 'qBittorrent requires a login: enter a username and password or an API key';
};

// Paths are relative to the configured URL, which ends with /api/v2.
export const createApi = (settings: QbittorrentSettings) => {
  const base = settings.url.replace(/\/+$/, '');
  const { apiKey, username } = settings;
  // Without credentials qBittorrent must be set to skip authentication for this address.
  const logsIn = !apiKey && username !== undefined;
  let cookie = '';
  let session: Promise<void> | undefined;

  const wrongUrl = () =>
    new TorrentClientError(
      'unreachable',
      `No qBittorrent API at ${settings.url}: the URL should end with /api/v2`,
    );

  // No Referer or Origin is sent: qBittorrent's CSRF check lets requests without them through,
  // while one that doesn't match the Host it sees (e.g. behind a proxy) would be refused.
  const send = async (path: string, body?: RequestBody): Promise<Response> => {
    try {
      return await fetch(`${base}/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : cookie ? { Cookie: cookie } : {},
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new TorrentClientError(
        'unreachable',
        `qBittorrent is unreachable at ${settings.url}: check the URL and that it is running`,
        { cause: error },
      );
    }
  };

  const logIn = async () => {
    cookie = '';
    const response = await send(
      'auth/login',
      new URLSearchParams({ username: username ?? '', password: settings.password ?? '' }),
    );
    if (response.status === 404) throw wrongUrl();
    if (response.status === 403) {
      throw new TorrentClientError(
        'unauthorized',
        'qBittorrent temporarily banned this address after too many failed logins',
      );
    }
    // Before 5.2 a failed login is still HTTP 200, with "Fails." instead of "Ok.".
    const text = await response.text();
    if (response.status === 401 || (response.status === 200 && text.trim() !== 'Ok.')) {
      throw new TorrentClientError('unauthorized', describeDenied(settings));
    }
    if (!response.ok) {
      throw new TorrentClientError(
        'rejected',
        `qBittorrent responded with HTTP ${response.status}`,
      );
    }
    cookie = sessionCookie(response) ?? '';
  };

  // Shared by concurrent calls; a failed attempt is forgotten so the next call tries again.
  const ensureSession = async () => {
    if (!logsIn) return;
    session ??= logIn().catch((error: unknown) => {
      session = undefined;
      throw error;
    });
    await session;
  };

  // Access is sorted out here; what any other status means is up to the caller.
  const request = async (path: string, body?: RequestBody): Promise<Response> => {
    await ensureSession();
    let response = await send(path, body);
    // The session expired or qBittorrent restarted: log in once more.
    if (response.status === 403 && logsIn) {
      session = undefined;
      await ensureSession();
      response = await send(path, body);
    }
    if (response.status === 401 || response.status === 403) {
      throw new TorrentClientError('unauthorized', describeDenied(settings));
    }
    return response;
  };

  const check = (path: string, response: Response) => {
    if (response.status === 404) throw wrongUrl();
    if (!response.ok) {
      throw new TorrentClientError(
        'rejected',
        `qBittorrent responded to ${path} with HTTP ${response.status}`,
      );
    }
  };

  return {
    request,
    check,
    wrongUrl,

    async text(path: string, body?: RequestBody): Promise<string> {
      const response = await request(path, body);
      check(path, response);
      return response.text();
    },

    async json<T>(path: string, schema: z.ZodType<T>): Promise<T> {
      const response = await request(path);
      check(path, response);
      const result = schema.safeParse(await response.json().catch(() => undefined));
      if (!result.success) {
        throw new TorrentClientError('rejected', `Unexpected response to ${path}`, {
          cause: result.error,
        });
      }
      return result.data;
    },
  };
};

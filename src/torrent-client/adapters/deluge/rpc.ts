import type { z } from 'zod';
import { TorrentClientError } from '../../errors.ts';
import { REQUEST_TIMEOUT_MS } from '../constants.ts';
import { sessionCookie } from '../helpers/index.ts';
import {
  BooleanResultSchema,
  EmptyResultSchema,
  HostsSchema,
  RpcEnvelopeSchema,
} from './schema.ts';
import type { DelugeSettings, RpcCall, RpcEnvelope } from './types.ts';

// The session expired, or a daemon method is unknown because the web UI lost its daemon.
// Logging in and connecting again fixes both.
const NOT_AUTHENTICATED = 1;
const UNKNOWN_METHOD = 2;

export const createRpc = (settings: DelugeSettings): RpcCall => {
  const wrongUrl = () =>
    new TorrentClientError(
      'unreachable',
      `No Deluge API at ${settings.url}: the URL should end with /json`,
    );
  let cookie = '';
  let requestId = 0;
  let session: Promise<void> | undefined;

  const send = async (method: string, params: unknown[]): Promise<RpcEnvelope> => {
    requestId += 1;
    let response: Response;
    try {
      response = await fetch(settings.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(cookie && { Cookie: cookie }),
        },
        body: JSON.stringify({ id: requestId, method, params }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new TorrentClientError(
        'unreachable',
        `Deluge is unreachable at ${settings.url}: check the URL and that it is running`,
        { cause: error },
      );
    }

    if (response.status === 404) throw wrongUrl();
    if (!response.ok) {
      throw new TorrentClientError('rejected', `Deluge responded with HTTP ${response.status}`);
    }
    cookie = sessionCookie(response) ?? cookie;

    // A page instead of JSON: the URL points at the web UI itself, not at its API.
    const body: unknown = await response.json().catch(() => undefined);
    if (body === undefined) throw wrongUrl();
    const envelope = RpcEnvelopeSchema.safeParse(body);
    if (!envelope.success) {
      throw new TorrentClientError('rejected', `Unexpected response to ${method}`, {
        cause: envelope.error,
      });
    }
    return envelope.data;
  };

  const resultOf = <T>(method: string, envelope: RpcEnvelope, schema: z.ZodType<T>): T => {
    if (envelope.error) throw new TorrentClientError('rejected', envelope.error.message);
    const result = schema.safeParse(envelope.result);
    if (!result.success) {
      throw new TorrentClientError('rejected', `Unexpected result of ${method}`, {
        cause: result.error,
      });
    }
    return result.data;
  };

  const call = async <T>(method: string, params: unknown[], schema: z.ZodType<T>) =>
    resultOf(method, await send(method, params), schema);

  // The web UI reaches the daemon over its own connection, which may not be open yet.
  const connectDaemon = async () => {
    if (await call('web.connected', [], BooleanResultSchema)) return;
    const [host] = await call('web.get_hosts', [], HostsSchema);
    if (!host) {
      throw new TorrentClientError(
        'unreachable',
        'Deluge Web UI has no daemon to connect to: add one in its Connection Manager',
      );
    }
    try {
      await call('web.connect', [host[0]], EmptyResultSchema);
    } catch (error) {
      if (!(error instanceof TorrentClientError) || error.kind !== 'rejected') throw error;
      throw new TorrentClientError(
        'unreachable',
        `Deluge Web UI could not connect to its daemon: ${error.message}`,
        { cause: error },
      );
    }
  };

  const logIn = async () => {
    cookie = '';
    if (!(await call('auth.login', [settings.password], BooleanResultSchema))) {
      throw new TorrentClientError('unauthorized', 'Deluge rejected the password');
    }
    await connectDaemon();
  };

  // Shared by concurrent calls; a failed attempt is forgotten so the next call tries again.
  const ensureSession = () => {
    session ??= logIn().catch((error: unknown) => {
      session = undefined;
      throw error;
    });
    return session;
  };

  return async (method, params, schema) => {
    await ensureSession();
    let envelope = await send(method, params);
    const code = envelope.error?.code;
    if (code === NOT_AUTHENTICATED || code === UNKNOWN_METHOD) {
      session = undefined;
      await ensureSession();
      envelope = await send(method, params);
    }
    return resultOf(method, envelope, schema);
  };
};

import { TorrentClientError } from '../../errors.ts';
import { basicAuthorization } from './helpers/index.ts';
import { RpcEnvelopeSchema } from './schema.ts';
import type { RpcCall, TransmissionSettings } from './types.ts';

const SESSION_ID_HEADER = 'X-Transmission-Session-Id';
const RPC_VERSION_HEADER = 'X-Transmission-Rpc-Version';
const REQUEST_TIMEOUT_MS = 10_000;

export const createRpc = (settings: TransmissionSettings): RpcCall => {
  const authorization =
    settings.username === undefined
      ? undefined
      : basicAuthorization(settings.username, settings.password ?? '');
  let sessionId = '';
  let requestId = 0;

  const send = async (body: string): Promise<Response> => {
    try {
      return await fetch(settings.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [SESSION_ID_HEADER]: sessionId,
          ...(authorization && { Authorization: authorization }),
        },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new TorrentClientError(
        'unreachable',
        `Transmission is unreachable at ${settings.url}`,
        {
          cause: error,
        },
      );
    }
  };

  // CSRF guard: the first request, and any after a daemon restart, gets 409 with a fresh session id.
  // Only 4.1+ (JSON-RPC 2.0) sends the RPC version header with it.
  const sendWithSession = async (body: string): Promise<Response> => {
    const response = await send(body);
    if (response.status !== 409) return response;
    if (!response.headers.has(RPC_VERSION_HEADER)) {
      throw new TorrentClientError('unsupported', 'Transmission 4.1 or newer is required');
    }
    sessionId = response.headers.get(SESSION_ID_HEADER) ?? '';
    return send(body);
  };

  return async (method, params, schema) => {
    requestId += 1;
    const body = JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params });
    const response = await sendWithSession(body);

    if (response.status === 401 || response.status === 403) {
      throw new TorrentClientError(
        'unauthorized',
        `Transmission denied access (HTTP ${response.status})`,
      );
    }
    if (!response.ok) {
      throw new TorrentClientError(
        'rejected',
        `Transmission responded with HTTP ${response.status}`,
      );
    }

    const envelope = RpcEnvelopeSchema.safeParse(await response.json().catch(() => undefined));
    if (!envelope.success) {
      throw new TorrentClientError('rejected', `Unexpected response to ${method}`, {
        cause: envelope.error,
      });
    }
    if (envelope.data.error) {
      const { error } = envelope.data;
      throw new TorrentClientError('rejected', error.data?.error_string ?? error.message);
    }

    const result = schema.safeParse(envelope.data.result);
    if (!result.success) {
      throw new TorrentClientError('rejected', `Unexpected result of ${method}`, {
        cause: result.error,
      });
    }
    return result.data;
  };
};

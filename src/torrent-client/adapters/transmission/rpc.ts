import { MIN_CLIENT_VERSIONS } from '../../constants.ts';
import { TorrentClientError } from '../../errors.ts';
import { REQUEST_TIMEOUT_MS } from '../constants.ts';
import { basicAuthorization } from './helpers/index.ts';
import { RpcEnvelopeSchema } from './schema.ts';
import type { RpcCall, TransmissionSettings } from './types.ts';

const SESSION_ID_HEADER = 'X-Transmission-Session-Id';
const RPC_VERSION_HEADER = 'X-Transmission-Rpc-Version';

export const createRpc = (settings: TransmissionSettings): RpcCall => {
  const wrongUrl = () =>
    new TorrentClientError(
      'unreachable',
      `No Transmission RPC at ${settings.url}: the URL should end with /transmission/rpc`,
    );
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
        `Transmission is unreachable at ${settings.url}: check the URL and that it is running`,
        { cause: error },
      );
    }
  };

  // CSRF guard: the first request, and any after a daemon restart, gets 409 with a fresh session id.
  // Only 4.1+ (JSON-RPC 2.0) sends the RPC version header with it.
  const sendWithSession = async (body: string): Promise<Response> => {
    const response = await send(body);
    if (response.status !== 409) return response;
    if (!response.headers.has(RPC_VERSION_HEADER)) {
      throw new TorrentClientError(
        'unsupported',
        `Transmission ${MIN_CLIENT_VERSIONS.transmission} or newer is required`,
      );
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
        'Transmission rejected the username or password',
      );
    }
    if (response.status === 404) throw wrongUrl();
    if (!response.ok) {
      throw new TorrentClientError(
        'rejected',
        `Transmission responded with HTTP ${response.status}`,
      );
    }

    // A page instead of JSON: the URL points at something other than the RPC endpoint.
    const json: unknown = await response.json().catch(() => undefined);
    if (json === undefined) throw wrongUrl();
    const envelope = RpcEnvelopeSchema.safeParse(json);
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

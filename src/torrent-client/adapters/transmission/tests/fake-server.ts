import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const SESSION_ID = 'fake-session';
export const DEFAULT_DOWNLOAD_DIR = '/downloads/complete';

type FakeTorrent = {
  hash_string: string;
  name: string;
  percent_done: number;
  rate_download: number;
  eta: number;
  status: number;
  download_dir: string;
  error: number;
  error_string: string;
  labels: string[];
};

type FakeOptions = {
  rpcVersion?: string;
  legacy?: boolean;
  credentials?: { username: string; password: string };
  failWith?: string;
  directories?: string[];
  // Older daemons answer a missing folder with size_bytes = -1 instead of an error.
  missingAsResult?: boolean;
};

// Mimics the Transmission 4.1 JSON-RPC endpoint, including the 409 session handshake and Basic auth.
export const startFakeTransmission = async (options: FakeOptions = {}) => {
  const calls: { method: string; params: Record<string, unknown> }[] = [];
  const torrents = new Map<string, FakeTorrent>();
  let handshakes = 0;

  const ref = (torrent: FakeTorrent) => ({
    id: 1,
    name: torrent.name,
    hash_string: torrent.hash_string,
  });

  const server = createServer(async (request, response) => {
    if (options.credentials) {
      const { username, password } = options.credentials;
      const expected = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
      if (request.headers.authorization !== expected) {
        response.writeHead(401).end();
        return;
      }
    }

    if (request.headers['x-transmission-session-id'] !== SESSION_ID) {
      handshakes += 1;
      response
        .writeHead(409, {
          'X-Transmission-Session-Id': SESSION_ID,
          ...(!options.legacy && { 'X-Transmission-Rpc-Version': options.rpcVersion ?? '6.0.0' }),
        })
        .end();
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const { id, method, params } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      id: number;
      method: string;
      params: Record<string, unknown>;
    };
    calls.push({ method, params });

    const reply = (payload: object) =>
      response
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ jsonrpc: '2.0', id, ...payload }));

    if (options.failWith) {
      reply({ error: { code: 7, message: 'error', data: { error_string: options.failWith } } });
      return;
    }

    switch (method) {
      case 'session_get':
        reply({
          result: {
            rpc_version_semver: options.rpcVersion ?? '6.0.0',
            version: '4.1.5 (deadbeef)',
          },
        });
        return;

      case 'torrent_add': {
        const hash =
          typeof params.metainfo === 'string'
            ? createHash('sha1').update(params.metainfo).digest('hex')
            : (/btih:([0-9a-f]{40})/i.exec(String(params.filename))?.[1] ?? '').toLowerCase();
        const existing = torrents.get(hash);
        if (existing) {
          reply({ result: { torrent_duplicate: ref(existing) } });
          return;
        }
        const torrent: FakeTorrent = {
          hash_string: hash,
          name: `torrent-${torrents.size + 1}`,
          percent_done: 0,
          rate_download: 0,
          eta: -2,
          status: 4,
          download_dir:
            typeof params.download_dir === 'string' ? params.download_dir : DEFAULT_DOWNLOAD_DIR,
          error: 0,
          error_string: '',
          labels: Array.isArray(params.labels) ? params.labels.map(String) : [],
        };
        torrents.set(hash, torrent);
        reply({ result: { torrent_added: ref(torrent) } });
        return;
      }

      case 'torrent_get': {
        const ids = Array.isArray(params.ids) ? params.ids.map(String) : [...torrents.keys()];
        reply({ result: { torrents: ids.flatMap((hash) => torrents.get(hash) ?? []) } });
        return;
      }

      case 'torrent_set_location': {
        const ids = Array.isArray(params.ids) ? params.ids.map(String) : [];
        for (const hash of ids) {
          const torrent = torrents.get(hash);
          if (torrent && params.move === true) torrent.download_dir = String(params.location);
        }
        reply({ result: {} });
        return;
      }

      case 'free_space': {
        const path = String(params.path);
        if (options.directories?.includes(path)) {
          reply({ result: { path, size_bytes: 1_000_000_000, total_size: 2_000_000_000 } });
        } else if (options.missingAsResult) {
          reply({ result: { path, size_bytes: -1, total_size: -1 } });
        } else {
          reply({
            error: {
              code: 8,
              message: 'system error',
              data: { error_string: 'No such file or directory' },
            },
          });
        }
        return;
      }

      default:
        reply({ error: { code: -32601, message: 'Method not found' } });
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/transmission/rpc`,
    calls,
    torrents,
    get handshakes() {
      return handshakes;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

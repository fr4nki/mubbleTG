import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export const PASSWORD = 'deluge';
export const DEFAULT_DOWNLOAD_DIR = '/downloads';

type FakeTorrent = {
  name: string;
  state: string;
  progress: number;
  download_payload_rate: number;
  eta: number;
  download_location: string;
  message: string;
};

type FakeOptions = {
  version?: string;
  // The web UI starts without a daemon connection unless told otherwise.
  connected?: boolean;
  hosts?: string[];
  directories?: string[];
  // Some versions raise an error for a missing folder instead of answering -1.
  missingAsError?: boolean;
};

// Mimics deluge-web's JSON-RPC endpoint: a cookie session from auth.login and a daemon connection
// that has to be opened before core.* methods exist.
export const startFakeDeluge = async (options: FakeOptions = {}) => {
  const calls: { method: string; params: unknown[] }[] = [];
  const torrents = new Map<string, FakeTorrent>();
  const sessions = new Set<string>();
  let connected = options.connected ?? false;
  let logins = 0;

  const add = (hash: string, name: string, opts: Record<string, unknown>) => {
    torrents.set(hash, {
      name,
      state: 'Downloading',
      progress: 0,
      download_payload_rate: 0,
      eta: 0,
      download_location:
        typeof opts.download_location === 'string' ? opts.download_location : DEFAULT_DOWNLOAD_DIR,
      message: 'OK',
    });
    return hash;
  };

  const handle = (method: string, params: unknown[]): unknown => {
    switch (method) {
      case 'web.connected':
        return connected;
      case 'web.get_hosts':
        return (options.hosts ?? ['host-1']).map((id) => [id, '127.0.0.1', 58846, 'localclient']);
      case 'web.connect':
        connected = true;
        return ['core.add_torrent_file'];
    }
    if (!connected) throw { message: 'Unknown method', code: 2 };

    switch (method) {
      case 'daemon.get_version':
        return options.version ?? '2.2.0';
      case 'core.get_torrents_status': {
        const [filter, keys] = params as [{ id: string[] }, string[]];
        return Object.fromEntries(
          filter.id.flatMap((hash) => {
            const torrent = torrents.get(hash);
            if (!torrent) return [];
            const fields = Object.entries(torrent).filter(([key]) => keys.includes(key));
            return [[hash, Object.fromEntries(fields)]];
          }),
        );
      }
      case 'core.add_torrent_file': {
        const [filename, dump, opts] = params as [string, string, Record<string, unknown>];
        const hash = createHash('sha1').update(dump).digest('hex');
        return add(hash, filename.replace(/\.torrent$/, ''), opts);
      }
      case 'core.add_torrent_magnet': {
        const [uri, opts] = params as [string, Record<string, unknown>];
        const hash = (/btih:([0-9a-f]{40})/i.exec(uri)?.[1] ?? '').toLowerCase();
        return add(hash, new URL(uri).searchParams.get('dn') ?? hash, opts);
      }
      case 'core.move_storage': {
        const [ids, dest] = params as [string[], string];
        for (const hash of ids) {
          const torrent = torrents.get(hash);
          if (torrent) torrent.download_location = dest;
        }
        return null;
      }
      case 'core.get_free_space': {
        const [path] = params as [string];
        if (options.directories?.includes(path)) return 1_000_000_000;
        if (options.missingAsError) {
          throw { message: `InvalidPathError: ${path} does not exist`, code: 3 };
        }
        return -1;
      }
      default:
        throw { message: 'Unknown method', code: 2 };
    }
  };

  const server = createServer(async (request, response) => {
    // deluge-web serves its UI at the root and answers anything unknown with 404.
    if (request.url === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!DOCTYPE html>');
      return;
    }
    if (request.url !== '/json') {
      response.writeHead(404).end();
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const { id, method, params } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      id: number;
      method: string;
      params: unknown[];
    };
    calls.push({ method, params });

    const reply = (payload: { result?: unknown; error?: unknown }, headers = {}) =>
      response
        .writeHead(200, { 'Content-Type': 'application/json', ...headers })
        .end(JSON.stringify({ id, result: null, error: null, ...payload }));

    if (method === 'auth.login') {
      if (params[0] !== PASSWORD) {
        reply({ result: false });
        return;
      }
      logins += 1;
      const session = `session-${logins}`;
      sessions.add(session);
      reply({ result: true }, { 'Set-Cookie': `_session_id=${session}; Path=/json` });
      return;
    }

    const session = /_session_id=([^;]+)/.exec(request.headers.cookie ?? '')?.[1];
    if (!session || !sessions.has(session)) {
      reply({ error: { message: 'Not authenticated', code: 1 } });
      return;
    }
    try {
      reply({ result: handle(method, params) });
    } catch (error) {
      reply({ error });
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/json`,
    calls,
    torrents,
    get logins() {
      return logins;
    },
    // What a deluge-web restart looks like to a client: sessions and the daemon connection are gone.
    restart: () => {
      sessions.clear();
      connected = false;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

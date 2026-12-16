import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

export const CREDENTIALS = { username: 'admin', password: 'secret' };
export const API_KEY = 'qbt_fake_key';
export const DEFAULT_SAVE_PATH = '/downloads';

type FakeTorrent = {
  hash: string;
  name: string;
  state: string;
  progress: number;
  dlspeed: number;
  eta: number;
  save_path: string;
  tags: string;
};

type FakeOptions = {
  version?: string;
  // Before 5.2: login and add answer HTTP 200 with "Ok." or "Fails." instead of status codes.
  legacy?: boolean;
  // qBittorrent can skip authentication for local or whitelisted addresses.
  bypassAuth?: boolean;
  banned?: boolean;
  directories?: string[];
};

const readForm = async (request: IncomingMessage): Promise<FormData> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return new Request('http://fake/', {
    method: 'POST',
    headers: { 'Content-Type': request.headers['content-type'] ?? '' },
    body: Buffer.concat(chunks),
  }).formData();
};

// Mimics qBittorrent's Web API v2: cookie sessions from auth/login or a Bearer API key.
export const startFakeQbittorrent = async (options: FakeOptions = {}) => {
  const calls: { path: string; form?: FormData }[] = [];
  const torrents = new Map<string, FakeTorrent>();
  const sessions = new Set<string>();
  let logins = 0;

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://fake');
    const path = url.pathname.replace(/^\/api\/v2\//, '');
    const form = request.method === 'POST' ? await readForm(request) : undefined;
    calls.push({ path, form });

    const send = (status: number, body = '', headers: Record<string, string> = {}) =>
      response.writeHead(status, headers).end(body);
    const json = (body: unknown) =>
      send(200, JSON.stringify(body), { 'Content-Type': 'application/json' });

    if (!url.pathname.startsWith('/api/v2/')) return send(404, 'Not Found');

    if (path === 'auth/login') {
      if (options.banned) return send(403, 'Your IP address has been banned');
      const { username, password } = CREDENTIALS;
      if (form?.get('username') !== username || form?.get('password') !== password) {
        return options.legacy ? send(200, 'Fails.') : send(401, 'Fails.');
      }
      logins += 1;
      const session = `session-${logins}`;
      sessions.add(session);
      const cookie = { 'Set-Cookie': `SID=${session}; HttpOnly; path=/` };
      return options.legacy ? send(200, 'Ok.', cookie) : send(204, '', cookie);
    }

    const authorization = request.headers.authorization;
    if (authorization !== undefined) {
      if (authorization !== `Bearer ${API_KEY}`) return send(401, 'Unauthorized');
    } else if (!options.bypassAuth) {
      const session = /SID=([^;]+)/.exec(request.headers.cookie ?? '')?.[1];
      if (!session || !sessions.has(session)) return send(403, 'Forbidden');
    }

    switch (path) {
      case 'app/version':
        return send(200, options.version ?? 'v5.1.2');

      case 'torrents/info': {
        const hashes = url.searchParams.get('hashes')?.split('|');
        return json([...torrents.values()].filter((item) => !hashes || hashes.includes(item.hash)));
      }

      case 'torrents/add': {
        const file = form?.get('torrents');
        const magnet = form?.get('urls');
        let hash = '';
        let name = '';
        if (file instanceof File) {
          if (file.size < 5) return send(415, 'Torrent file is not valid');
          hash = createHash('sha1')
            .update(Buffer.from(await file.arrayBuffer()))
            .digest('hex');
          name = file.name.replace(/\.torrent$/, '');
        } else if (typeof magnet === 'string') {
          hash = (/btih:([0-9a-f]{40})/i.exec(magnet)?.[1] ?? '').toLowerCase();
          name = new URL(magnet).searchParams.get('dn') ?? hash;
        }
        if (!hash || torrents.has(hash)) {
          return options.legacy ? send(200, 'Fails.') : send(409, 'Fails.');
        }
        const savePath = form?.get('savepath');
        torrents.set(hash, {
          hash,
          name,
          state: 'downloading',
          progress: 0,
          dlspeed: 0,
          eta: 8_640_000,
          save_path: typeof savePath === 'string' ? savePath : DEFAULT_SAVE_PATH,
          tags: String(form?.get('tags') ?? ''),
        });
        return send(200, options.legacy ? 'Ok.' : '');
      }

      case 'torrents/setLocation': {
        const location = String(form?.get('location') ?? '');
        if (!location) return send(400, 'Save path cannot be empty');
        for (const hash of String(form?.get('hashes')).split('|')) {
          const torrent = torrents.get(hash);
          if (torrent) torrent.save_path = location;
        }
        return send(200);
      }

      case 'app/getDirectoryContent': {
        const dirPath = url.searchParams.get('dirPath') ?? '';
        if (!dirPath.startsWith('/')) return send(400, 'Invalid directory path');
        if (!options.directories?.includes(dirPath)) return send(404, 'Directory does not exist');
        return json([]);
      }

      default:
        return send(404, 'Not Found');
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/api/v2`,
    calls,
    torrents,
    get logins() {
      return logins;
    },
    // Sessions expire, and a restart forgets them all.
    expireSessions: () => sessions.clear(),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

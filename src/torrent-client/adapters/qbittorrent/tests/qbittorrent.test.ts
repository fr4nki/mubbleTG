import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import type { TorrentSource } from '../../../types.ts';
import { createQbittorrentClient } from '../qbittorrent.ts';
import type { QbittorrentSettings } from '../types.ts';
import { API_KEY, CREDENTIALS, DEFAULT_SAVE_PATH, startFakeQbittorrent } from './fake-server.ts';

const FILE_DATA = Buffer.from('d4:infod4:name1:x6:pieces0:ee', 'latin1');
// The fake hashes what it receives; the real infohash doesn't matter here.
const FILE_HASH = createHash('sha1').update(FILE_DATA).digest('hex');
const FILE_SOURCE: TorrentSource = {
  kind: 'file',
  data: FILE_DATA,
  infoHash: FILE_HASH,
  name: 'x',
  size: 1,
};

const MAGNET_HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
const MAGNET_SOURCE: TorrentSource = {
  kind: 'magnet',
  uri: `magnet:?xt=urn:btih:${MAGNET_HASH}&dn=Example`,
  infoHash: MAGNET_HASH,
  name: 'Example',
};

const withLogin = (url: string, password = CREDENTIALS.password): QbittorrentSettings => ({
  type: 'qbittorrent',
  url,
  username: CREDENTIALS.username,
  password,
});

describe('qbittorrent adapter', () => {
  test('logs in once and returns the version without the "v"', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));

    assert.deepEqual(await client.getInfo(), { client: 'qbittorrent', version: '5.1.2' });
    await client.getInfo();
    assert.equal(fake.logins, 1);
  });

  test('understands logins before 5.2, which answer "Ok." and "Fails."', async (t) => {
    const fake = await startFakeQbittorrent({ legacy: true });
    t.after(fake.close);
    assert.equal((await createQbittorrentClient(withLogin(fake.url)).getInfo()).version, '5.1.2');
    await assert.rejects(createQbittorrentClient(withLogin(fake.url, 'nope')).getInfo(), {
      kind: 'unauthorized',
      message: 'qBittorrent rejected the username or password',
    });
  });

  test('explains a wrong password, a ban, a wrong URL and an old version', async (t) => {
    const fake = await startFakeQbittorrent();
    const banned = await startFakeQbittorrent({ banned: true });
    const old = await startFakeQbittorrent({ version: 'v4.6.3' });
    for (const server of [fake, banned, old]) t.after(server.close);

    await assert.rejects(createQbittorrentClient(withLogin(fake.url, 'nope')).getInfo(), {
      kind: 'unauthorized',
      message: 'qBittorrent rejected the username or password',
    });
    await assert.rejects(createQbittorrentClient(withLogin(banned.url)).getInfo(), {
      kind: 'unauthorized',
      message: /banned this address/,
    });
    const wrongUrl = withLogin(fake.url.replace('/api/v2', ''));
    await assert.rejects(createQbittorrentClient(wrongUrl).getInfo(), {
      kind: 'unreachable',
      message: /the URL should end with \/api\/v2/,
    });
    await assert.rejects(createQbittorrentClient(withLogin(old.url)).getInfo(), {
      kind: 'unsupported',
      message: 'qBittorrent 5.0 or newer is required, got 4.6.3',
    });
  });

  test('uses an API key instead of logging in', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const settings = { type: 'qbittorrent' as const, url: fake.url, apiKey: API_KEY };

    assert.equal((await createQbittorrentClient(settings).getInfo()).version, '5.1.2');
    assert.equal(fake.logins, 0);
    await assert.rejects(createQbittorrentClient({ ...settings, apiKey: 'wrong' }).getInfo(), {
      kind: 'unauthorized',
      message: /rejected the API key/,
    });
  });

  test('works without credentials only where qBittorrent skips authentication', async (t) => {
    const open = await startFakeQbittorrent({ bypassAuth: true });
    const closed = await startFakeQbittorrent();
    t.after(open.close);
    t.after(closed.close);

    const settingsFor = (url: string) => ({ type: 'qbittorrent' as const, url });
    assert.equal((await createQbittorrentClient(settingsFor(open.url)).getInfo()).version, '5.1.2');
    await assert.rejects(createQbittorrentClient(settingsFor(closed.url)).getInfo(), {
      kind: 'unauthorized',
      message: /requires a login/,
    });
  });

  test('reports a stopped qBittorrent as unreachable', async () => {
    const fake = await startFakeQbittorrent();
    await fake.close();
    await assert.rejects(createQbittorrentClient(withLogin(fake.url)).getInfo(), {
      name: 'TorrentClientError',
      kind: 'unreachable',
    });
  });

  test('logs in again when the session expires', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));
    await client.getInfo();
    fake.expireSessions();
    assert.equal((await client.getInfo()).version, '5.1.2');
    assert.equal(fake.logins, 2);
  });

  test('adds a .torrent file into a folder with a tag, then reports a duplicate', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));

    const added = await client.add(FILE_SOURCE, { downloadDir: '/data/movies', label: 'mubble' });
    assert.deepEqual(added, { hash: FILE_HASH, name: 'x', duplicate: false });
    const form = fake.calls.find((call) => call.path === 'torrents/add')?.form;
    assert.equal(form?.get('savepath'), '/data/movies');
    assert.equal(form?.get('autoTMM'), 'false');
    assert.equal(form?.get('tags'), 'mubble');
    assert.equal((form?.get('torrents') as File | null)?.name, 'x.torrent');
    assert.equal(fake.torrents.get(FILE_HASH)?.save_path, '/data/movies');

    assert.deepEqual(await client.add(FILE_SOURCE, {}), {
      hash: FILE_HASH,
      name: 'x',
      duplicate: true,
    });
    assert.equal(fake.calls.filter((call) => call.path === 'torrents/add').length, 1);
  });

  test('adds a magnet into the default folder, leaving the folder to qBittorrent', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));

    const added = await client.add(MAGNET_SOURCE, {});
    assert.deepEqual(added, { hash: MAGNET_HASH, name: 'Example', duplicate: false });
    const form = fake.calls.find((call) => call.path === 'torrents/add')?.form;
    assert.equal(form?.get('urls'), MAGNET_SOURCE.uri);
    assert.equal(form?.get('savepath'), null);
    assert.equal(form?.get('autoTMM'), null);
    assert.equal(fake.torrents.get(MAGNET_HASH)?.save_path, DEFAULT_SAVE_PATH);
  });

  test('explains a torrent file qBittorrent cannot read or a failed add before 5.2', async (t) => {
    const fake = await startFakeQbittorrent();
    const legacy = await startFakeQbittorrent({ legacy: true });
    t.after(fake.close);
    t.after(legacy.close);

    const broken: TorrentSource = {
      kind: 'file',
      data: Buffer.from('d'),
      infoHash: 'a',
      name: 'b',
      size: 1,
    };
    await assert.rejects(createQbittorrentClient(withLogin(fake.url)).add(broken, {}), {
      kind: 'rejected',
      message: 'qBittorrent could not read the torrent file',
    });
    const noHash: TorrentSource = { kind: 'magnet', uri: 'magnet:?dn=x', infoHash: 'b' };
    await assert.rejects(createQbittorrentClient(withLogin(legacy.url)).add(noHash, {}), {
      kind: 'rejected',
      message: 'qBittorrent did not add the torrent',
    });
  });

  test('reads statuses, including errors qBittorrent gives no text for', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));
    await client.add(MAGNET_SOURCE, { downloadDir: '/data/tv' });
    const torrent = fake.torrents.get(MAGNET_HASH);
    if (torrent) Object.assign(torrent, { state: 'stalledUP', progress: 1 });

    assert.deepEqual(await client.getTorrents([MAGNET_HASH, 'f'.repeat(40)]), [
      {
        hash: MAGNET_HASH,
        name: 'Example',
        state: 'seeding',
        progress: 1,
        downloadSpeed: 0,
        eta: undefined,
        downloadDir: '/data/tv',
        errorMessage: undefined,
      },
    ]);

    if (torrent) Object.assign(torrent, { state: 'downloading', dlspeed: 2_000_000, eta: 90 });
    const [downloading] = await client.getTorrents([MAGNET_HASH]);
    assert.equal(downloading?.downloadSpeed, 2_000_000);
    assert.equal(downloading?.eta, 90);

    if (torrent) Object.assign(torrent, { state: 'missingFiles', progress: 0.5 });
    const [missing] = await client.getTorrents([MAGNET_HASH]);
    assert.equal(missing?.state, 'error');
    assert.equal(missing?.errorMessage, 'Files are missing');

    assert.deepEqual(await client.getTorrents([]), []);
  });

  test('moves a torrent to another folder', async (t) => {
    const fake = await startFakeQbittorrent();
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));
    await client.add(MAGNET_SOURCE, { downloadDir: '/data/tv' });
    await client.move(MAGNET_HASH, '/data/movies');
    assert.equal(fake.torrents.get(MAGNET_HASH)?.save_path, '/data/movies');
  });

  test('checks whether a folder exists, without free space', async (t) => {
    const fake = await startFakeQbittorrent({ directories: ['/data/tv'] });
    t.after(fake.close);
    const client = createQbittorrentClient(withLogin(fake.url));
    assert.deepEqual(await client.checkDirectory('/data/tv'), {
      exists: true,
      freeSpace: undefined,
    });
    assert.equal((await client.checkDirectory('/data/nope')).exists, false);
    assert.equal((await client.checkDirectory('data/tv')).exists, false);
  });
});

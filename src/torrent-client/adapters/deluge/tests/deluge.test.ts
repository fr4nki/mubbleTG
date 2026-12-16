import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import type { TorrentSource } from '../../../types.ts';
import { createDelugeClient } from '../deluge.ts';
import { DEFAULT_DOWNLOAD_DIR, PASSWORD, startFakeDeluge } from './fake-server.ts';

const FILE_DATA = Buffer.from('d4:infod4:name1:x6:pieces0:ee', 'latin1');
const FILE_DUMP = FILE_DATA.toString('base64');
// The fake hashes what it receives; the real infohash doesn't matter here.
const FILE_HASH = createHash('sha1').update(FILE_DUMP).digest('hex');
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

const settingsFor = (url: string, password = PASSWORD) => ({
  type: 'deluge' as const,
  url,
  password,
});

describe('deluge adapter', () => {
  test('logs in, connects the web UI to its daemon and returns the version', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));

    assert.deepEqual(await client.getInfo(), { client: 'deluge', version: '2.2.0' });
    await client.getInfo();
    assert.equal(fake.logins, 1);
    assert.deepEqual(
      fake.calls.slice(0, 4).map((call) => call.method),
      ['auth.login', 'web.connected', 'web.get_hosts', 'web.connect'],
    );
    assert.deepEqual(fake.calls[3]?.params, ['host-1']);
  });

  test('skips connecting when the web UI is already connected', async (t) => {
    const fake = await startFakeDeluge({ connected: true });
    t.after(fake.close);
    await createDelugeClient(settingsFor(fake.url)).getInfo();
    assert.ok(!fake.calls.some((call) => call.method === 'web.connect'));
  });

  test('explains a wrong password, a wrong URL, a missing daemon and an old version', async (t) => {
    const fake = await startFakeDeluge();
    const noHosts = await startFakeDeluge({ hosts: [] });
    const old = await startFakeDeluge({ version: '1.3.15' });
    for (const server of [fake, noHosts, old]) t.after(server.close);

    await assert.rejects(createDelugeClient(settingsFor(fake.url, 'nope')).getInfo(), {
      kind: 'unauthorized',
      message: 'Deluge rejected the password',
    });
    for (const url of [fake.url.replace('/json', ''), fake.url.replace('/json', '/api')]) {
      await assert.rejects(createDelugeClient(settingsFor(url)).getInfo(), {
        kind: 'unreachable',
        message: `No Deluge API at ${url}: the URL should end with /json`,
      });
    }
    await assert.rejects(createDelugeClient(settingsFor(noHosts.url)).getInfo(), {
      kind: 'unreachable',
      message: /no daemon to connect to/,
    });
    await assert.rejects(createDelugeClient(settingsFor(old.url)).getInfo(), {
      kind: 'unsupported',
      message: 'Deluge 2.0 or newer is required, got 1.3.15',
    });
  });

  test('reports a stopped web UI as unreachable', async () => {
    const fake = await startFakeDeluge();
    await fake.close();
    await assert.rejects(createDelugeClient(settingsFor(fake.url)).getInfo(), {
      name: 'TorrentClientError',
      kind: 'unreachable',
    });
  });

  test('logs in and connects again after deluge-web restarts', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));
    await client.getInfo();
    fake.restart();
    assert.equal((await client.getInfo()).version, '2.2.0');
    assert.equal(fake.logins, 2);
  });

  test('adds a .torrent file into a folder, then reports it as a duplicate', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));

    const added = await client.add(FILE_SOURCE, { downloadDir: '/data/movies', label: 'mubble' });
    assert.deepEqual(added, { hash: FILE_HASH, name: 'x', duplicate: false });
    const call = fake.calls.find((item) => item.method === 'core.add_torrent_file');
    assert.deepEqual(call?.params, ['x.torrent', FILE_DUMP, { download_location: '/data/movies' }]);
    assert.equal(fake.torrents.get(FILE_HASH)?.download_location, '/data/movies');

    const again = await client.add(FILE_SOURCE, {});
    assert.deepEqual(again, { hash: FILE_HASH, name: 'x', duplicate: true });
    assert.equal(fake.calls.filter((call) => call.method === 'core.add_torrent_file').length, 1);
  });

  test('adds a magnet into the default folder when none is given', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));

    const added = await client.add(MAGNET_SOURCE, {});
    assert.deepEqual(added, { hash: MAGNET_HASH, name: 'Example', duplicate: false });
    const call = fake.calls.find((item) => item.method === 'core.add_torrent_magnet');
    assert.deepEqual(call?.params, [MAGNET_SOURCE.uri, {}]);
    assert.equal(fake.torrents.get(MAGNET_HASH)?.download_location, DEFAULT_DOWNLOAD_DIR);
  });

  test('reads statuses: percent becomes a fraction, an error keeps its message', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));
    await client.add(MAGNET_SOURCE, { downloadDir: '/data/tv' });
    const torrent = fake.torrents.get(MAGNET_HASH);
    if (torrent) Object.assign(torrent, { state: 'Seeding', progress: 100 });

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

    if (torrent) {
      Object.assign(torrent, {
        state: 'Downloading',
        progress: 10,
        download_payload_rate: 500_000,
        eta: 300,
      });
    }
    const [downloading] = await client.getTorrents([MAGNET_HASH]);
    assert.equal(downloading?.downloadSpeed, 500_000);
    assert.equal(downloading?.eta, 300);

    if (torrent) Object.assign(torrent, { state: 'Error', progress: 42.5, message: 'Disk full' });
    const [failed] = await client.getTorrents([MAGNET_HASH]);
    assert.equal(failed?.state, 'error');
    assert.equal(failed?.progress, 0.425);
    assert.equal(failed?.errorMessage, 'Disk full');

    assert.deepEqual(await client.getTorrents([]), []);
  });

  test('moves a torrent to another folder', async (t) => {
    const fake = await startFakeDeluge();
    t.after(fake.close);
    const client = createDelugeClient(settingsFor(fake.url));
    await client.add(MAGNET_SOURCE, { downloadDir: '/data/tv' });
    await client.move(MAGNET_HASH, '/data/movies');
    assert.equal(fake.torrents.get(MAGNET_HASH)?.download_location, '/data/movies');
  });

  test('checks folders whether a missing one is answered with -1 or with an error', async (t) => {
    const fake = await startFakeDeluge({ directories: ['/data/tv'] });
    const raising = await startFakeDeluge({ directories: ['/data/tv'], missingAsError: true });
    t.after(fake.close);
    t.after(raising.close);

    for (const url of [fake.url, raising.url]) {
      const client = createDelugeClient(settingsFor(url));
      assert.deepEqual(await client.checkDirectory('/data/tv'), {
        exists: true,
        freeSpace: 1_000_000_000,
      });
      assert.deepEqual(await client.checkDirectory('/data/nope'), {
        exists: false,
        freeSpace: undefined,
      });
    }
  });
});

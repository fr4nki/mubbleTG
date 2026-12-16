import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { TorrentSource } from '../../../types.ts';
import { createTransmissionClient } from '../transmission.ts';
import { DEFAULT_DOWNLOAD_DIR, startFakeTransmission } from './fake-server.ts';

const FILE_DATA = Buffer.from('d4:infod4:name1:x6:pieces0:ee', 'latin1');
const FILE_SOURCE: TorrentSource = {
  kind: 'file',
  data: FILE_DATA,
  infoHash: 'unused',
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

describe('transmission adapter', () => {
  test('completes the session handshake once and returns the version', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    assert.deepEqual(await client.getInfo(), { client: 'transmission', version: '4.1.5' });
    await client.getInfo();
    assert.equal(fake.handshakes, 1);
  });

  test('reports Transmission older than 4.1 as unsupported', async (t) => {
    const legacy = await startFakeTransmission({ legacy: true });
    const old = await startFakeTransmission({ rpcVersion: '5.4.0' });
    t.after(legacy.close);
    t.after(old.close);

    for (const url of [legacy.url, old.url]) {
      await assert.rejects(createTransmissionClient({ type: 'transmission', url }).getInfo(), {
        name: 'TorrentClientError',
        kind: 'unsupported',
      });
    }
  });

  test('sends Basic auth and reports wrong credentials as unauthorized', async (t) => {
    const fake = await startFakeTransmission({
      credentials: { username: 'admin', password: 'secret' },
    });
    t.after(fake.close);

    const wrong = createTransmissionClient({
      type: 'transmission',
      url: fake.url,
      username: 'admin',
      password: 'nope',
    });
    await assert.rejects(wrong.getInfo(), { name: 'TorrentClientError', kind: 'unauthorized' });

    const right = createTransmissionClient({
      type: 'transmission',
      url: fake.url,
      username: 'admin',
      password: 'secret',
    });
    assert.equal((await right.getInfo()).version, '4.1.5');
  });

  test('reports a stopped daemon as unreachable', async () => {
    const fake = await startFakeTransmission();
    await fake.close();
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    await assert.rejects(client.getInfo(), { name: 'TorrentClientError', kind: 'unreachable' });
  });

  test('adds a .torrent file with download dir and label, then reports a duplicate', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    const added = await client.add(FILE_SOURCE, { downloadDir: '/data/movies', label: 'mubble' });
    assert.equal(added.duplicate, false);
    assert.deepEqual(fake.calls.at(-1), {
      method: 'torrent_add',
      params: {
        metainfo: FILE_DATA.toString('base64'),
        download_dir: '/data/movies',
        labels: ['mubble'],
      },
    });

    const again = await client.add(FILE_SOURCE, { downloadDir: '/data/other' });
    assert.deepEqual(again, { ...added, duplicate: true });
  });

  test('adds a magnet link through filename', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    const added = await client.add(MAGNET_SOURCE, { downloadDir: '/data/music' });
    assert.equal(added.hash, MAGNET_HASH);
    assert.deepEqual(fake.calls.at(-1)?.params, {
      filename: MAGNET_SOURCE.kind === 'magnet' ? MAGNET_SOURCE.uri : '',
      download_dir: '/data/music',
    });
  });

  test('maps torrent status, progress and local errors', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    const { hash } = await client.add(MAGNET_SOURCE, { downloadDir: '/data/music' });

    const torrent = fake.torrents.get(hash);
    assert.ok(torrent);
    Object.assign(torrent, { status: 6, percent_done: 1, error: 1, error_string: 'tracker down' });
    let [status] = await client.getTorrents([hash]);
    assert.equal(status?.state, 'seeding');
    assert.equal(status?.progress, 1);
    assert.equal(status?.errorMessage, 'tracker down');

    Object.assign(torrent, { error: 3, error_string: 'No space left on device' });
    [status] = await client.getTorrents([hash]);
    assert.equal(status?.state, 'error');
  });

  test('reports download speed, and the ETA only when Transmission knows it', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    const { hash } = await client.add(MAGNET_SOURCE, {});
    const torrent = fake.torrents.get(hash);
    assert.ok(torrent);

    Object.assign(torrent, { percent_done: 0.42, rate_download: 3_250_000, eta: 720 });
    let [status] = await client.getTorrents([hash]);
    assert.equal(status?.downloadSpeed, 3_250_000);
    assert.equal(status?.eta, 720);

    Object.assign(torrent, { rate_download: 0, eta: -2 });
    [status] = await client.getTorrents([hash]);
    assert.equal(status?.downloadSpeed, 0);
    assert.equal(status?.eta, undefined);
  });

  test('does not query Transmission for an empty hash list', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    assert.deepEqual(await client.getTorrents([]), []);
    assert.equal(fake.calls.length, 0);
  });

  test('moves torrent data', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    const { hash } = await client.add(MAGNET_SOURCE, { downloadDir: '/data/music' });

    await client.move(hash, '/data/archive');
    assert.deepEqual(fake.calls.at(-1), {
      method: 'torrent_set_location',
      params: { ids: [hash], location: '/data/archive', move: true },
    });
    assert.equal(fake.torrents.get(hash)?.download_dir, '/data/archive');
  });

  test('reports RPC errors as rejected with the server message', async (t) => {
    const fake = await startFakeTransmission({ failWith: 'download directory is not writable' });
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    await assert.rejects(client.add(MAGNET_SOURCE, { downloadDir: '/readonly' }), {
      name: 'TorrentClientError',
      kind: 'rejected',
      message: 'download directory is not writable',
    });
  });
});

describe('transmission adapter: directories', () => {
  test('asks Transmission whether a folder exists and how much space is free', async (t) => {
    const fake = await startFakeTransmission({ directories: ['/media/movies'] });
    const legacy = await startFakeTransmission({ missingAsResult: true });
    t.after(fake.close);
    t.after(legacy.close);

    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    assert.deepEqual(await client.checkDirectory('/media/movies'), {
      exists: true,
      freeSpace: 1_000_000_000,
    });
    assert.deepEqual(await client.checkDirectory('/media/nope'), {
      exists: false,
      freeSpace: undefined,
    });
    assert.deepEqual(fake.calls.at(-1), { method: 'free_space', params: { path: '/media/nope' } });

    const old = createTransmissionClient({ type: 'transmission', url: legacy.url });
    assert.equal((await old.checkDirectory('/media/nope')).exists, false);
  });

  test('does not mistake an unreachable Transmission for a missing folder', async () => {
    const fake = await startFakeTransmission({ directories: ['/media/movies'] });
    await fake.close();
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });
    await assert.rejects(client.checkDirectory('/media/movies'), {
      name: 'TorrentClientError',
      kind: 'unreachable',
    });
  });
});

describe('transmission adapter: default folder', () => {
  test('leaves the folder to Transmission when none is given', async (t) => {
    const fake = await startFakeTransmission();
    t.after(fake.close);
    const client = createTransmissionClient({ type: 'transmission', url: fake.url });

    const { hash } = await client.add(MAGNET_SOURCE, { label: 'mubble' });
    const call = fake.calls.find((item) => item.method === 'torrent_add');
    assert.equal('download_dir' in (call?.params ?? {}), false);
    assert.equal((await client.getTorrents([hash]))[0]?.downloadDir, DEFAULT_DOWNLOAD_DIR);
  });
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import { InvalidTorrentSourceError } from '../errors.ts';
import { sourceFromFile, sourceFromMagnet } from '../source.ts';

const INFO =
  'd6:lengthi1024e4:name8:file.txt12:piece lengthi16384e6:pieces20:aaaaaaaaaaaaaaaaaaaae';
const TORRENT = Buffer.from(`d8:announce20:http://tracker.local4:info${INFO}e`, 'latin1');
const INFO_HASH = createHash('sha1').update(INFO, 'latin1').digest('hex');

const UTF8_NAME = 'Фильм (2026)';
const UTF8_NAME_BYTES = Buffer.from(UTF8_NAME, 'utf8');
const TORRENT_WITH_UTF8_NAME = Buffer.concat([
  Buffer.from(`d4:infod4:name8:fallback10:name.utf-8${UTF8_NAME_BYTES.length}:`, 'latin1'),
  UTF8_NAME_BYTES,
  Buffer.from('6:pieces0:ee', 'latin1'),
]);

const HEX_HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
const BASE32_HASH = 'YEX6DQDLXISUVHOJ6UM3GNNKPQJWPKEK';

describe('sourceFromFile', () => {
  test('takes the name and hashes the original info bytes', () => {
    const source = sourceFromFile(TORRENT);
    assert.equal(source.kind, 'file');
    assert.equal(source.name, 'file.txt');
    assert.equal(source.infoHash, INFO_HASH);
    assert.equal(source.kind === 'file' && source.size, 1024);
  });

  test('adds up the files of a multi-file torrent', () => {
    const info = 'd5:filesld6:lengthi100eed6:lengthi250eee4:name3:dir6:pieces0:e';
    const source = sourceFromFile(Buffer.from(`d4:info${info}e`, 'latin1'));
    assert.equal(source.kind === 'file' && source.size, 350);
  });

  test('prefers name.utf-8 over name', () => {
    assert.equal(sourceFromFile(TORRENT_WITH_UTF8_NAME).name, UTF8_NAME);
  });

  test('rejects data that is not bencode', () => {
    assert.throws(
      () => sourceFromFile(Buffer.from('<html>nope</html>')),
      InvalidTorrentSourceError,
    );
  });

  test('rejects trailing garbage after the torrent', () => {
    const withGarbage = Buffer.concat([TORRENT, Buffer.from('garbage')]);
    assert.throws(() => sourceFromFile(withGarbage), InvalidTorrentSourceError);
  });

  test('rejects deep nesting instead of overflowing the stack', () => {
    const nested = Buffer.from(`${'l'.repeat(10_000)}${'e'.repeat(10_000)}`);
    assert.throws(() => sourceFromFile(nested), InvalidTorrentSourceError);
  });

  test('rejects v2-only torrents', () => {
    const v2Only = Buffer.from('d4:infod12:meta versioni2e4:name1:xee', 'latin1');
    assert.throws(() => sourceFromFile(v2Only), /v2-only/);
  });
});

describe('sourceFromMagnet', () => {
  test('normalizes a hex info hash and decodes the display name', () => {
    const source = sourceFromMagnet(
      `magnet:?xt=urn:btih:${HEX_HASH.toUpperCase()}&dn=Some+Movie%20(2026)`,
    );
    assert.deepEqual(source, {
      kind: 'magnet',
      uri: `magnet:?xt=urn:btih:${HEX_HASH.toUpperCase()}&dn=Some+Movie%20(2026)`,
      infoHash: HEX_HASH,
      name: 'Some Movie (2026)',
    });
  });

  test('converts a base32 info hash to hex', () => {
    assert.equal(sourceFromMagnet(`magnet:?xt=urn:btih:${BASE32_HASH}`).infoHash, HEX_HASH);
  });

  test('rejects magnets without a v1 info hash and non-magnet links', () => {
    assert.throws(
      () => sourceFromMagnet('magnet:?xt=urn:btmh:1220abcd'),
      InvalidTorrentSourceError,
    );
    assert.throws(
      () => sourceFromMagnet('https://example.com/file.torrent'),
      InvalidTorrentSourceError,
    );
  });
});

import { createHash } from 'node:crypto';
import type { TorrentSource } from '../types.ts';
import { InvalidTorrentSourceError } from './errors.ts';
import { decodeBencode, normalizeInfoHash, torrentSize } from './helpers/index.ts';
import type { DecodedBencode } from './types.ts';

const BTIH_PREFIX = 'urn:btih:';

const textDecoder = new TextDecoder();

export const sourceFromFile = (data: Uint8Array): TorrentSource => {
  let decoded: DecodedBencode;
  try {
    decoded = decodeBencode(data);
  } catch (error) {
    throw new InvalidTorrentSourceError('Not a valid .torrent file', { cause: error });
  }

  const info = decoded.value instanceof Map ? decoded.value.get('info') : undefined;
  if (!(info instanceof Map) || !decoded.infoBytes) {
    throw new InvalidTorrentSourceError('Torrent file has no info dictionary');
  }
  if (!info.has('pieces')) {
    throw new InvalidTorrentSourceError('BitTorrent v2-only torrents are not supported');
  }

  const name = info.get('name.utf-8') ?? info.get('name');
  if (!(name instanceof Uint8Array))
    throw new InvalidTorrentSourceError('Torrent file has no name');

  return {
    kind: 'file',
    data,
    infoHash: createHash('sha1').update(decoded.infoBytes).digest('hex'),
    name: textDecoder.decode(name),
    size: torrentSize(info),
  };
};

export const sourceFromMagnet = (uri: string): TorrentSource => {
  if (!/^magnet:\?/i.test(uri)) throw new InvalidTorrentSourceError('Not a magnet link');

  const params = new URLSearchParams(uri.slice('magnet:?'.length));
  const topic = params.getAll('xt').find((value) => value.toLowerCase().startsWith(BTIH_PREFIX));
  if (!topic) throw new InvalidTorrentSourceError('Magnet link has no BitTorrent v1 info hash');

  return {
    kind: 'magnet',
    uri,
    infoHash: normalizeInfoHash(topic.slice(BTIH_PREFIX.length)),
    name: params.get('dn') ?? undefined,
  };
};

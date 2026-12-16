import { MIN_CLIENT_VERSIONS } from '../../constants.ts';
import { TorrentClientError } from '../../errors.ts';
import type { TorrentClient } from '../../types.ts';
import { compareVersions } from '../helpers/index.ts';
import { toTorrentStatus } from './helpers/index.ts';
import { createRpc } from './rpc.ts';
import {
  EmptyResultSchema,
  FreeSpaceSchema,
  TorrentIdSchema,
  TorrentNamesSchema,
  TorrentsStatusSchema,
  VersionSchema,
} from './schema.ts';
import type { DelugeSettings } from './types.ts';

const TORRENT_FIELDS = [
  'name',
  'state',
  'progress',
  'download_payload_rate',
  'eta',
  'download_location',
  'message',
];

export const createDelugeClient = (settings: DelugeSettings): TorrentClient => {
  const call = createRpc(settings);

  return {
    async getInfo() {
      const version = await call('daemon.get_version', [], VersionSchema);
      if (compareVersions(version, MIN_CLIENT_VERSIONS.deluge) < 0) {
        throw new TorrentClientError(
          'unsupported',
          `Deluge ${MIN_CLIENT_VERSIONS.deluge} or newer is required, got ${version}`,
        );
      }
      return { client: 'deluge', version };
    },

    // Labels need Deluge's Label plugin, so none is set.
    async add(source, { downloadDir }) {
      // Deluge refuses a torrent it already has with a bare error, so the duplicate is found first.
      const existing = await call(
        'core.get_torrents_status',
        [{ id: [source.infoHash] }, ['name']],
        TorrentNamesSchema,
      );
      const duplicate = existing[source.infoHash];
      if (duplicate) return { hash: source.infoHash, name: duplicate.name, duplicate: true };

      const options = downloadDir ? { download_location: downloadDir } : {};
      const hash =
        source.kind === 'file'
          ? await call(
              'core.add_torrent_file',
              [`${source.name}.torrent`, Buffer.from(source.data).toString('base64'), options],
              TorrentIdSchema,
            )
          : await call('core.add_torrent_magnet', [source.uri, options], TorrentIdSchema);
      if (!hash) throw new TorrentClientError('rejected', 'Deluge did not add the torrent');
      return { hash, name: source.name ?? hash, duplicate: false };
    },

    async move(hash, downloadDir) {
      await call('core.move_storage', [[hash], downloadDir], EmptyResultSchema);
    },

    async getTorrents(hashes) {
      if (hashes.length === 0) return [];
      const torrents = await call(
        'core.get_torrents_status',
        [{ id: hashes }, TORRENT_FIELDS],
        TorrentsStatusSchema,
      );
      return Object.entries(torrents).map(([hash, torrent]) => toTorrentStatus(hash, torrent));
    },

    // A missing folder comes back as -1 or, in some versions, as an error.
    async checkDirectory(path) {
      try {
        const freeSpace = await call('core.get_free_space', [path], FreeSpaceSchema);
        return freeSpace >= 0
          ? { exists: true, freeSpace }
          : { exists: false, freeSpace: undefined };
      } catch (error) {
        if (error instanceof TorrentClientError && error.kind === 'rejected') {
          return { exists: false, freeSpace: undefined };
        }
        throw error;
      }
    },
  };
};

import { MIN_CLIENT_VERSIONS } from '../../constants.ts';
import { TorrentClientError } from '../../errors.ts';
import type { TorrentClient } from '../../types.ts';
import { compareVersions } from '../helpers/index.ts';
import { toTorrentStatus } from './helpers/index.ts';
import { createRpc } from './rpc.ts';
import {
  EmptyResultSchema,
  FreeSpaceResultSchema,
  SessionInfoSchema,
  TorrentAddResultSchema,
  TorrentGetResultSchema,
} from './schema.ts';
import type { TransmissionSettings } from './types.ts';

const MIN_RPC_VERSION = '6.0.0';

const TORRENT_FIELDS = [
  'hash_string',
  'name',
  'percent_done',
  'rate_download',
  'eta',
  'status',
  'download_dir',
  'error',
  'error_string',
];

export const createTransmissionClient = (settings: TransmissionSettings): TorrentClient => {
  const call = createRpc(settings);

  return {
    async getInfo() {
      const session = await call(
        'session_get',
        { fields: ['rpc_version_semver', 'version'] },
        SessionInfoSchema,
      );
      if (compareVersions(session.rpc_version_semver, MIN_RPC_VERSION) < 0) {
        throw new TorrentClientError(
          'unsupported',
          `Transmission ${MIN_CLIENT_VERSIONS.transmission} or newer is required, got ${session.version}`,
        );
      }
      return {
        client: 'transmission',
        version: session.version.split(' ', 1)[0] ?? session.version,
      };
    },

    async add(source, { downloadDir, label }) {
      const result = await call(
        'torrent_add',
        {
          ...(source.kind === 'file'
            ? { metainfo: Buffer.from(source.data).toString('base64') }
            : { filename: source.uri }),
          ...(downloadDir && { download_dir: downloadDir }),
          ...(label && { labels: [label] }),
        },
        TorrentAddResultSchema,
      );
      const torrent = 'torrent_added' in result ? result.torrent_added : result.torrent_duplicate;
      return {
        hash: torrent.hash_string,
        name: torrent.name,
        duplicate: 'torrent_duplicate' in result,
      };
    },

    async move(hash, downloadDir) {
      await call(
        'torrent_set_location',
        { ids: [hash], location: downloadDir, move: true },
        EmptyResultSchema,
      );
    },

    async getTorrents(hashes) {
      // Transmission treats missing ids as "all torrents".
      if (hashes.length === 0) return [];
      const { torrents } = await call(
        'torrent_get',
        { ids: hashes, fields: TORRENT_FIELDS },
        TorrentGetResultSchema,
      );
      return torrents.map(toTorrentStatus);
    },

    // A missing folder comes back as an RPC error or, in some versions, as size_bytes = -1.
    async checkDirectory(path) {
      try {
        const { size_bytes } = await call('free_space', { path }, FreeSpaceResultSchema);
        return size_bytes >= 0
          ? { exists: true, freeSpace: size_bytes }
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

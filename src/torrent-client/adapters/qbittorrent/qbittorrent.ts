import { MIN_CLIENT_VERSIONS } from '../../constants.ts';
import { TorrentClientError } from '../../errors.ts';
import type { TorrentClient } from '../../types.ts';
import { compareVersions } from '../helpers/index.ts';
import { createApi } from './api.ts';
import { toTorrentStatus } from './helpers/index.ts';
import { TorrentsInfoSchema, VersionSchema } from './schema.ts';
import type { QbittorrentSettings } from './types.ts';

export const createQbittorrentClient = (settings: QbittorrentSettings): TorrentClient => {
  const api = createApi(settings);

  const findTorrents = (hashes: string[]) =>
    api.json(
      `torrents/info?${new URLSearchParams({ hashes: hashes.join('|') })}`,
      TorrentsInfoSchema,
    );

  return {
    async getInfo() {
      // Anything but a version means something other than qBittorrent's API answered.
      const reply = VersionSchema.safeParse((await api.text('app/version')).trim());
      if (!reply.success) throw api.wrongUrl();
      const version = reply.data.replace(/^v/, '');
      if (compareVersions(version, MIN_CLIENT_VERSIONS.qbittorrent) < 0) {
        throw new TorrentClientError(
          'unsupported',
          `qBittorrent ${MIN_CLIENT_VERSIONS.qbittorrent} or newer is required, got ${version}`,
        );
      }
      return { client: 'qbittorrent', version };
    },

    async add(source, { downloadDir, label }) {
      // qBittorrent answers a duplicate with a bare failure, so the duplicate is found first.
      const [duplicate] = await findTorrents([source.infoHash]);
      if (duplicate) return { hash: duplicate.hash, name: duplicate.name, duplicate: true };

      const form = new FormData();
      if (source.kind === 'file') {
        const file = new Blob([new Uint8Array(source.data)], { type: 'application/x-bittorrent' });
        form.append('torrents', file, `${source.name}.torrent`);
      } else {
        form.append('urls', source.uri);
      }
      if (downloadDir) {
        form.append('savepath', downloadDir);
        // With automatic torrent management on by default, qBittorrent would ignore savepath.
        form.append('autoTMM', 'false');
      }
      if (label) form.append('tags', label);

      const response = await api.request('torrents/add', form);
      if (response.status === 415) {
        throw new TorrentClientError('rejected', 'qBittorrent could not read the torrent file');
      }
      // Nothing added: HTTP 409 since 5.2, before that HTTP 200 with "Fails.".
      const text = await response.text();
      if (response.status === 409 || text.trim() === 'Fails.') {
        throw new TorrentClientError('rejected', 'qBittorrent did not add the torrent');
      }
      api.check('torrents/add', response);
      return { hash: source.infoHash, name: source.name ?? source.infoHash, duplicate: false };
    },

    async move(hash, downloadDir) {
      const response = await api.request(
        'torrents/setLocation',
        new URLSearchParams({ hashes: hash, location: downloadDir }),
      );
      if (response.status === 409) {
        throw new TorrentClientError('rejected', `qBittorrent could not create ${downloadDir}`);
      }
      api.check('torrents/setLocation', response);
    },

    async getTorrents(hashes) {
      // Without hashes qBittorrent lists every torrent.
      if (hashes.length === 0) return [];
      return (await findTorrents(hashes)).map(toTorrentStatus);
    },

    // A missing folder is HTTP 404, a path that isn't absolute HTTP 400. Free space is only known
    // for the disk of qBittorrent's default folder, so none is reported for any folder.
    async checkDirectory(path) {
      const query = new URLSearchParams({ dirPath: path, mode: 'dirs' });
      const response = await api.request(`app/getDirectoryContent?${query}`);
      if (response.status === 404 || response.status === 400) {
        return { exists: false, freeSpace: undefined };
      }
      api.check('app/getDirectoryContent', response);
      return { exists: true, freeSpace: undefined };
    },
  };
};

import type { TorrentStatus } from '../../../types.ts';
import type { RpcTorrent } from '../types.ts';
import { mapStatus } from './map-status.ts';

export const toTorrentStatus = (torrent: RpcTorrent): TorrentStatus => ({
  hash: torrent.hash_string,
  name: torrent.name,
  state: mapStatus(torrent.status, torrent.error),
  progress: torrent.percent_done,
  downloadSpeed: torrent.rate_download,
  // -1: not downloading, -2: unknown.
  eta: torrent.eta > 0 ? torrent.eta : undefined,
  downloadDir: torrent.download_dir,
  errorMessage: torrent.error === 0 ? undefined : torrent.error_string,
});

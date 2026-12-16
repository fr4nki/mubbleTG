import type { TorrentStatus } from '../../../types.ts';
import type { QbittorrentTorrent } from '../types.ts';
import { mapState } from './map-state.ts';

// qBittorrent's API has no error text, only the state.
// qBittorrent reports an unknown ETA as 100 days.
const UNKNOWN_ETA = 8_640_000;

const ERROR_MESSAGES: Record<string, string> = {
  error: 'qBittorrent reported an error',
  missingFiles: 'Files are missing',
};

export const toTorrentStatus = (torrent: QbittorrentTorrent): TorrentStatus => ({
  hash: torrent.hash,
  name: torrent.name,
  state: mapState(torrent.state),
  progress: torrent.progress,
  downloadSpeed: torrent.dlspeed,
  eta: torrent.eta > 0 && torrent.eta < UNKNOWN_ETA ? torrent.eta : undefined,
  downloadDir: torrent.save_path,
  errorMessage: ERROR_MESSAGES[torrent.state],
});

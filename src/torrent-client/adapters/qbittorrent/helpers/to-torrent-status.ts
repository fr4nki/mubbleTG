import type { TorrentStatus } from '../../../types.ts';
import type { QbittorrentTorrent } from '../types.ts';
import { mapState } from './map-state.ts';

// qBittorrent's API has no error text, only the state.
const ERROR_MESSAGES: Record<string, string> = {
  error: 'qBittorrent reported an error',
  missingFiles: 'Files are missing',
};

export const toTorrentStatus = (torrent: QbittorrentTorrent): TorrentStatus => ({
  hash: torrent.hash,
  name: torrent.name,
  state: mapState(torrent.state),
  progress: torrent.progress,
  downloadDir: torrent.save_path,
  errorMessage: ERROR_MESSAGES[torrent.state],
});

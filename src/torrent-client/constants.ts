import type { TorrentClientType } from './types.ts';

// Shown in the settings form and in "version too old" errors, so both always agree.
export const MIN_CLIENT_VERSIONS: Record<TorrentClientType, string> = {
  transmission: '4.1',
  qbittorrent: '5.0',
  deluge: '2.0',
};

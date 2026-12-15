import type { TorrentClientSettings } from '../../../torrent-client/index.ts';

export const CLIENT_LABELS: Record<TorrentClientSettings['type'], string> = {
  transmission: 'Transmission',
};

import type { TorrentStatus } from '../../../types.ts';
import type { DelugeTorrent } from '../types.ts';
import { mapState } from './map-state.ts';

export const toTorrentStatus = (hash: string, torrent: DelugeTorrent): TorrentStatus => {
  const state = mapState(torrent.state);
  return {
    hash,
    name: torrent.name,
    state,
    // Deluge reports percent.
    progress: torrent.progress / 100,
    downloadDir: torrent.download_location,
    // Outside the error state the message is a plain "OK" or a tracker note.
    errorMessage: state === 'error' ? torrent.message : undefined,
  };
};

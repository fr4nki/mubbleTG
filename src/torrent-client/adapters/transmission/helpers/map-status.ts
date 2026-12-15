import type { TorrentState } from '../../../types.ts';

const STATES: Record<number, TorrentState> = {
  0: 'stopped',
  1: 'checking',
  2: 'checking',
  3: 'queued',
  4: 'downloading',
  5: 'queued',
  6: 'seeding',
};

// Tracker warnings and errors (1, 2) don't stop the download; only a local error (3) does.
const LOCAL_ERROR = 3;

export const mapStatus = (status: number, error: number): TorrentState =>
  error === LOCAL_ERROR ? 'error' : (STATES[status] ?? 'error');

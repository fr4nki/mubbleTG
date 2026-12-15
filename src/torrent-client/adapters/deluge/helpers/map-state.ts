import type { TorrentState } from '../../../types.ts';

// Moving files is local disk work like checking, and there is no state of its own for it.
const STATES: Record<string, TorrentState> = {
  Allocating: 'checking',
  Checking: 'checking',
  Moving: 'checking',
  Downloading: 'downloading',
  Seeding: 'seeding',
  Paused: 'stopped',
  Queued: 'queued',
  Error: 'error',
};

export const mapState = (state: string): TorrentState => STATES[state] ?? 'downloading';

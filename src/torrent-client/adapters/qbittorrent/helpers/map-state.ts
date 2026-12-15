import type { TorrentState } from '../../../types.ts';

// "paused" states were renamed to "stopped" in qBittorrent 5.0; both are listed for older ones.
// Moving files is local disk work like checking, and there is no state of its own for it.
const STATES: Record<string, TorrentState> = {
  error: 'error',
  missingFiles: 'error',
  uploading: 'seeding',
  stalledUP: 'seeding',
  forcedUP: 'seeding',
  stoppedUP: 'stopped',
  pausedUP: 'stopped',
  stoppedDL: 'stopped',
  pausedDL: 'stopped',
  queuedUP: 'queued',
  queuedDL: 'queued',
  checkingUP: 'checking',
  checkingDL: 'checking',
  checkingResumeData: 'checking',
  allocating: 'checking',
  moving: 'checking',
  downloading: 'downloading',
  metaDL: 'downloading',
  forcedMetaDL: 'downloading',
  stalledDL: 'downloading',
  forcedDL: 'downloading',
};

export const mapState = (state: string): TorrentState => STATES[state] ?? 'downloading';

import type { Destination } from '../../../database/index.ts';

export type Direction = 'up' | 'down';

export type DirectoryStatus =
  | { state: 'found'; freeSpace: number | undefined }
  | { state: 'not-found' }
  | { state: 'no-client' }
  | { state: 'error'; message: string };

export type DestinationsPageState = {
  destinations: Destination[];
  currentUsername: string | undefined;
  notice?: string;
  error?: string;
  editForm?: { id: number; icon: string; label: string; error: string };
};

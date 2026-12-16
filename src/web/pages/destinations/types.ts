import type { Destination } from '../../../database/index.ts';
import type { HeaderOptions } from '../../layout/index.ts';

export type Direction = 'up' | 'down';

export type DirectoryStatus =
  | { state: 'found'; freeSpace: number | undefined }
  | { state: 'not-found' }
  | { state: 'no-client' }
  | { state: 'error'; message: string };

export type DestinationsPageState = {
  destinations: Destination[];
  header: HeaderOptions;
  notice?: string;
  error?: string;
  editForm?: { id: number; icon: string; label: string; error: string };
};

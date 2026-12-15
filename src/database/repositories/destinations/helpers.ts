import { posix } from 'node:path';
import { MAX_DESTINATION_LABEL_LENGTH } from './constants.ts';
import type { Destination, DestinationLook, DestinationRow } from './types.ts';

export const toDestination = (row: DestinationRow): Destination => ({
  id: row.id,
  label: row.label,
  icon: row.icon ?? undefined,
  path: row.path,
});

export const destinationTitle = ({ icon, label }: DestinationLook): string =>
  icon ? `${icon} ${label}` : label;

export const defaultLabel = (path: string): string =>
  (posix.basename(path) || path).slice(0, MAX_DESTINATION_LABEL_LENGTH);

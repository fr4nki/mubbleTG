import type { DestinationsRepository, OpenHistoryEntry } from '../database/index.ts';
import { destinationTitle } from '../database/index.ts';
import { BOT_TEXTS } from '../telegram/index.ts';

// The folder as the user knows it: the button title if the destination still exists.
export const folderName = (
  entry: OpenHistoryEntry,
  destinations: DestinationsRepository,
): string => {
  const destination =
    entry.destinationId === undefined ? undefined : destinations.get(entry.destinationId);
  if (destination) return destinationTitle(destination);
  return entry.downloadDir || BOT_TEXTS.defaultFolderButton;
};

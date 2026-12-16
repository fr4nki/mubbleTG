import type { TorrentClientSettings } from '../../../torrent-client/index.ts';
import type { DestinationsPageDependencies } from '../../types.ts';
import { describeTorrentClientError } from '../helpers.ts';
import type { Direction, DirectoryStatus } from './types.ts';

export const parseId = (value: string): number | undefined =>
  /^\d{1,9}$/.test(value) ? Number(value) : undefined;

// Swaps the destination with its neighbour; at either end the order stays as it is.
export const movedOrder = (ids: number[], id: number, direction: Direction): number[] => {
  const from = ids.indexOf(id);
  const to = direction === 'up' ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  const order = [...ids];
  [order[from], order[to]] = [order[to] as number, order[from] as number];
  return order;
};

export const savedUrl = (title: string): string =>
  `/destinations?${new URLSearchParams({ notice: 'destination-saved', title })}`;

export const noticeFromQuery = (query: Record<string, string | undefined>): string | undefined =>
  query.notice === 'destination-saved' ? `Folder saved: ${query.title ?? ''}` : undefined;

export const directoryStatus = async (
  client: TorrentClientSettings | undefined,
  path: string,
  checkDirectory: DestinationsPageDependencies['checkDirectory'],
): Promise<DirectoryStatus> => {
  if (!client) return { state: 'no-client' };
  try {
    const { exists, freeSpace } = await checkDirectory(client, path);
    return exists ? { state: 'found', freeSpace } : { state: 'not-found' };
  } catch (error) {
    return { state: 'error', message: describeTorrentClientError(error) };
  }
};

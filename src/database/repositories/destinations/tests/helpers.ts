import { createLogger } from '../../../../logger/index.ts';
import { createTestDatabase } from '../../../tests/test-database.ts';
import { createDestinationsRepository } from '../destinations.ts';
import type { Destination } from '../types.ts';

export const createTestDestinations = () =>
  createDestinationsRepository(createTestDatabase(), createLogger('silent'));

export const setupDestinations = () => {
  const destinations = createTestDestinations();
  destinations.sync(['/data/movies', '/data/shows', '/data/music']);
  const [movies, shows, music] = destinations.list() as [Destination, Destination, Destination];
  return { destinations, movies, shows, music };
};

export const labelsOf = (destinations: Destination[]) =>
  destinations.map((destination) => destination.label);

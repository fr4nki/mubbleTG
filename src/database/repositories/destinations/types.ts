export type DestinationRow = {
  id: number;
  label: string;
  icon: string | null;
  path: string;
  position: number;
};

export type Destination = {
  id: number;
  label: string;
  icon: string | undefined;
  path: string;
};

export type DestinationLook = {
  label: string;
  icon: string | undefined;
};

export type SyncResult = {
  added: string[];
  removed: string[];
};

export type DestinationsRepository = {
  list(): Destination[];
  get(id: number): Destination | undefined;
  // Only how the folder looks on its button can change; the path comes from configuration.
  update(id: number, look: DestinationLook): Destination | undefined;
  reorder(ids: number[]): void;
  // Paths come only from configuration: new ones are appended, the rest are removed.
  sync(paths: string[]): SyncResult;
};

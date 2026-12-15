// Assets and the background status checks are requested several times per page view.
const QUIET_PATHS = [
  /^\/static\//,
  /^\/favicon/,
  /^\/apple-touch-icon\.png$/,
  /^\/manifest\.webmanifest$/,
  /^\/settings\/status\//,
  /^\/destinations\/\d+\/status$/,
];

export const isQuietPath = (path: string): boolean =>
  QUIET_PATHS.some((pattern) => pattern.test(path));

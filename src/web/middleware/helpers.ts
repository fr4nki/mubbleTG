// Assets and the background status checks are requested several times per page view, and Docker
// asks for /health every 30 seconds.
const QUIET_PATHS = [
  /^\/static\//,
  /^\/favicon/,
  /^\/apple-touch-icon\.png$/,
  /^\/manifest\.webmanifest$/,
  /^\/connections\/status\//,
  /^\/destinations\/\d+\/status$/,
  /^\/health$/,
];

export const isQuietPath = (path: string): boolean =>
  QUIET_PATHS.some((pattern) => pattern.test(path));

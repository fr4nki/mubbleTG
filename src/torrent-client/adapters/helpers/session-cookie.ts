// The cookie a login set, as "name=value"; qBittorrent names it differently across versions.
export const sessionCookie = (response: Response): string | undefined =>
  response.headers.getSetCookie()[0]?.split(';', 1)[0];

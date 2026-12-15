export type NewSession = {
  tokenHash: string;
  username: string;
  expiresAt: Date;
};

export type SessionsRepository = {
  create(session: NewSession): void;
  findValid(tokenHash: string, now: Date): { username: string } | undefined;
  remove(tokenHash: string): void;
  removeExpired(now: Date): number;
  removeForUser(username: string, exceptTokenHash?: string): void;
};

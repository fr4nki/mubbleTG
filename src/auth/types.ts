import type { AuthConfig } from '../config/index.ts';
import type { AdminsRepository, SessionsRepository } from '../database/index.ts';
import type { Logger } from '../logger/index.ts';

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'throttled'; retryAfterSeconds: number };

export type AuthService = {
  login(username: string, password: string): Promise<LoginResult>;
  authenticate(token: string): string | undefined;
  logout(token: string): void;
};

export type AuthServiceDependencies = {
  admins: AdminsRepository;
  sessions: SessionsRepository;
  logger: Logger;
};

export type LoginThrottle = {
  retryAfterMs(username: string, now: number): number;
  recordFailure(username: string, now: number): void;
  reset(username: string): void;
};

export type InitAuthDependencies = {
  config: AuthConfig;
  admins: AdminsRepository;
  sessions: SessionsRepository;
  logger: Logger;
};

export type AdminSummary = {
  username: string;
  isMain: boolean;
  createdAt: string;
};

export type AdminActionResult =
  { ok: true } | { ok: false; reason: 'exists' | 'not-found' | 'main-admin' | 'self' };

export type AdminsService = {
  list(): AdminSummary[];
  create(username: string, password: string): Promise<AdminActionResult>;
  changePassword(
    username: string,
    password: string,
    currentToken?: string,
  ): Promise<AdminActionResult>;
  remove(username: string, currentUsername: string | undefined): AdminActionResult;
};

export type AdminsServiceDependencies = {
  admins: AdminsRepository;
  sessions: SessionsRepository;
};

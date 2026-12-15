export type AdminRow = {
  username: string;
  password_hash: string;
  is_env: number;
  created_at: string;
};

export type Admin = {
  username: string;
  passwordHash: string;
  isEnv: boolean;
  createdAt: string;
};

export type AdminsRepository = {
  list(): Admin[];
  get(username: string): Admin | undefined;
  create(username: string, passwordHash: string): void;
  updatePassword(username: string, passwordHash: string): boolean;
  remove(username: string): boolean;
  syncEnvAdmin(username: string, passwordHash: string): void;
};

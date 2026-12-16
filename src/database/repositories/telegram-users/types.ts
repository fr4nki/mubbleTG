// waiting: sent /start and waits for a decision; blocked: the bot ignores them, /start included.
export type TelegramUserStatus = 'waiting' | 'allowed' | 'blocked';

export type TelegramUserRow = {
  telegram_id: number;
  name: string;
  username: string | null;
  status: TelegramUserStatus;
  created_at: string;
};

export type TelegramUser = {
  telegramId: number;
  name: string;
  username: string | undefined;
  status: TelegramUserStatus;
  createdAt: string;
};

export type NewTelegramUser = {
  telegramId: number;
  name: string;
};

export type AccessRequest = NewTelegramUser & {
  username: string | undefined;
};

// known: the ID is already there in any status, so nothing changes.
export type AccessRequestResult = 'recorded' | 'known' | 'full';

export type TelegramUsersRepository = {
  list(): TelegramUser[];
  get(telegramId: number): TelegramUser | undefined;
  // Allows the user under this name, whatever their status was.
  save(user: NewTelegramUser): TelegramUser;
  rename(telegramId: number, name: string): void;
  setStatus(telegramId: number, status: Exclude<TelegramUserStatus, 'waiting'>): void;
  request(request: AccessRequest): AccessRequestResult;
  countWaiting(): number;
  remove(telegramId: number): boolean;
  isAllowed(telegramId: number): boolean;
};

export type TelegramUserRow = {
  telegram_id: number;
  name: string;
  created_at: string;
};

export type TelegramUser = {
  telegramId: number;
  name: string;
  createdAt: string;
};

export type NewTelegramUser = {
  telegramId: number;
  name: string;
};

export type TelegramUsersRepository = {
  list(): TelegramUser[];
  get(telegramId: number): TelegramUser | undefined;
  save(user: NewTelegramUser): TelegramUser;
  remove(telegramId: number): boolean;
  isAllowed(telegramId: number): boolean;
};

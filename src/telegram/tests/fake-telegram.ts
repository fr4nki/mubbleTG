import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

type FakeTelegramOptions = {
  username?: string;
  startedChatIds?: number[];
  blockedChatIds?: number[];
};

type SentMessage = { chatId: number; text: string };

const readJson = async (request: IncomingMessage): Promise<Record<string, unknown>> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const body = Buffer.concat(chunks).toString();
  return body ? (JSON.parse(body) as Record<string, unknown>) : {};
};

const reply = (status: number, body: unknown) => ({ status, body });

const error = (status: number, description: string) =>
  reply(status, { ok: false, error_code: status, description });

// Answers like the Bot API: getMe and sendMessage for the known token, 401 for any other token.
// sendMessage succeeds only for chats that started the bot, the way real Telegram behaves.
export const startFakeTelegram = async (
  validToken: string,
  { username = 'mubble_bot', startedChatIds = [], blockedChatIds = [] }: FakeTelegramOptions = {},
) => {
  const sentMessages: SentMessage[] = [];

  const answer = async (request: IncomingMessage) => {
    if (!request.url?.startsWith(`/bot${validToken}/`)) return error(401, 'Unauthorized');
    const method = request.url.slice(`/bot${validToken}/`.length);

    if (method === 'getMe') {
      const bot = { id: 1, is_bot: true, first_name: 'Bot', username, can_join_groups: false };
      return reply(200, { ok: true, result: bot });
    }
    if (method === 'sendMessage') {
      const { chat_id: chatId, text } = (await readJson(request)) as {
        chat_id: number;
        text: string;
      };
      if (blockedChatIds.includes(chatId))
        return error(403, 'Forbidden: bot was blocked by the user');
      if (!startedChatIds.includes(chatId)) return error(400, 'Bad Request: chat not found');
      sentMessages.push({ chatId, text });
      const message = { message_id: 1, date: 0, chat: { id: chatId, type: 'private' }, text };
      return reply(200, { ok: true, result: message });
    }
    return error(404, 'Not Found');
  };

  const server = createServer(async (request, response) => {
    const { status, body } = await answer(request);
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    apiRoot: `http://127.0.0.1:${port}`,
    sentMessages,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

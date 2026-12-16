import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_TEXTS } from '../../telegram/index.ts';
import { TorrentClientError } from '../../torrent-client/index.ts';
import {
  commandUpdate,
  documentUpdate,
  keyboardOf,
  MAGNET,
  messageUpdate,
  ORIGINAL_DOCUMENT,
  pressUpdate,
  STRANGER_ID,
  setupBot,
  strangerStart,
  USER_ID,
} from './helpers.ts';

const folderData = (setup: Awaited<ReturnType<typeof setupBot>>, path: string) =>
  `folder:${setup.repositories.destinations.list().find((item) => item.path === path)?.id}`;

test('stays silent for strangers and group chats', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }, { from: STRANGER_ID }));
  await setup.bot.handleUpdate(
    messageUpdate({ text: MAGNET }, { chat: { id: -100, type: 'group', title: 'Group' } }),
  );
  await setup.bot.handleUpdate(documentUpdate());
  assert.equal(
    setup.callsTo('sendMessage').length,
    1,
    'only the allowed user in a private chat gets an answer',
  );
});

test("records a stranger's /start as an access request without answering", async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(
    strangerStart({ first_name: 'Maria', last_name: 'Ivanova', username: 'maria' }),
  );
  await setup.bot.handleUpdate(strangerStart({ first_name: 'Someone else' }));
  await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }, { from: STRANGER_ID }));

  assert.deepEqual(setup.calls, []);
  const request = setup.repositories.telegramUsers.get(STRANGER_ID);
  assert.equal(request?.status, 'waiting');
  assert.equal(request?.name, 'Maria Ivanova');
  assert.equal(request?.username, 'maria');
  assert.equal(setup.repositories.telegramUsers.countWaiting(), 1);
});

test('ignores a blocked user completely, /start included, and groups as before', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  setup.repositories.telegramUsers.setStatus(USER_ID, 'blocked');
  await setup.bot.handleUpdate(commandUpdate('/start'));
  await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }));
  // Nor is a stranger's /start in a group a request.
  await setup.bot.handleUpdate(
    commandUpdate('/start', {
      from: STRANGER_ID,
      chat: { id: -100, type: 'group', title: 'Group' },
    }),
  );

  assert.deepEqual(setup.calls, []);
  assert.equal(setup.repositories.telegramUsers.get(USER_ID)?.status, 'blocked');
  assert.equal(setup.repositories.telegramUsers.countWaiting(), 0);
});

test('greets on /start and explains what to send otherwise', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(commandUpdate('/start'));
  await setup.bot.handleUpdate(messageUpdate({ text: 'hello' }));
  await setup.bot.handleUpdate(messageUpdate({ sticker: { file_id: 's' } as never }));
  assert.deepEqual(
    setup.callsTo('sendMessage').map((call) => call.payload.text),
    [BOT_TEXTS.start, BOT_TEXTS.help, BOT_TEXTS.help],
  );
});

test('offers the folders under a .torrent file with its size', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(documentUpdate());

  const [reply] = setup.callsTo('sendMessage');
  assert.equal(reply?.payload.text, `${BOT_TEXTS.chooseFolder}\nSize: 4 GB`);
  assert.deepEqual(reply?.payload.reply_parameters, { message_id: 10 });
  assert.deepEqual(
    keyboardOf(reply?.payload ?? {}).map((row) => row.map((button) => button.text)),
    [['Movies'], ['TvShows'], [BOT_TEXTS.cancelButton]],
  );
});

test('shows free space on the folders and marks those the torrent will not fit in', async (t) => {
  const setup = await setupBot({
    freeSpace: { '/data/Movies': 1.2 * 1024 ** 4, '/data/TvShows': 2 * 1024 ** 3 },
  });
  t.after(setup.close);
  await setup.bot.handleUpdate(documentUpdate());
  await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }));

  const [file, magnet] = setup.callsTo('sendMessage');
  const buttons = (call: typeof file) =>
    keyboardOf(call?.payload ?? {}).map((row) => row.map((button) => button.text));
  assert.deepEqual(buttons(file), [
    ['Movies · 1.2 TB free'],
    ['⚠️ TvShows · 2 GB free'],
    [BOT_TEXTS.cancelButton],
  ]);
  // A magnet link has no known size: free space only, no warnings and no size line.
  assert.equal(magnet?.payload.text, BOT_TEXTS.chooseFolder);
  assert.deepEqual(buttons(magnet), [
    ['Movies · 1.2 TB free'],
    ['TvShows · 2 GB free'],
    [BOT_TEXTS.cancelButton],
  ]);
});

test('answers a broken .torrent file right away', async (t) => {
  const setup = await setupBot({ fileBody: Buffer.from('not bencode') });
  t.after(setup.close);
  await setup.bot.handleUpdate(documentUpdate());
  assert.deepEqual(
    setup.callsTo('sendMessage').map((call) => call.payload.text),
    [BOT_TEXTS.invalidTorrent],
  );
});

test('rejects files that are not torrents or are too big to download', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(
    documentUpdate({ file_name: 'movie.mkv', mime_type: 'video/x-matroska' }),
  );
  await setup.bot.handleUpdate(documentUpdate({ file_size: 21 * 1024 * 1024 }));
  assert.deepEqual(
    setup.callsTo('sendMessage').map((call) => call.payload.text),
    [BOT_TEXTS.notATorrent, BOT_TEXTS.fileTooBig],
  );
});

test('offers the folders under a magnet link and rejects a broken one', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(messageUpdate({ text: `Here you go: ${MAGNET}` }));
  await setup.bot.handleUpdate(messageUpdate({ text: 'magnet:?dn=no-hash' }));
  assert.deepEqual(
    setup.callsTo('sendMessage').map((call) => call.payload.text),
    [BOT_TEXTS.chooseFolder, BOT_TEXTS.invalidMagnet],
  );
});

test('downloads the file only after a folder is chosen, then adds it and records it', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/TvShows'), ORIGINAL_DOCUMENT));

  assert.deepEqual(setup.callsTo('getFile')[0]?.payload, { file_id: 'file-1' });
  const [added] = setup.added;
  assert.equal(added?.source.kind, 'file');
  assert.deepEqual(added?.options, { downloadDir: '/data/TvShows', label: 'mubble' });
  assert.equal(
    setup.callsTo('editMessageText')[0]?.payload.text,
    BOT_TEXTS.added('movie', 'TvShows'),
  );
  assert.equal(setup.callsTo('answerCallbackQuery').length, 1);
});

test('adds a magnet link from the original message', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), { text: MAGNET }));
  assert.equal(setup.added[0]?.source.kind, 'magnet');
  assert.equal(setup.callsTo('getFile').length, 0);
});

test('reports a torrent that is already in the client', async (t) => {
  const setup = await setupBot({
    add: async () => ({ hash: 'abc', name: 'movie', duplicate: true }),
  });
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), { text: MAGNET }));
  assert.equal(setup.callsTo('editMessageText')[0]?.payload.text, BOT_TEXTS.duplicate('movie'));
});

test('cancels without downloading anything', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate('cancel', ORIGINAL_DOCUMENT));
  assert.equal(setup.callsTo('editMessageText')[0]?.payload.text, BOT_TEXTS.cancelled);
  assert.equal(setup.callsTo('getFile').length, 0);
  assert.deepEqual(setup.added, []);
});

test('asks to send again when the original message is gone', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies')));
  assert.equal(setup.callsTo('editMessageText')[0]?.payload.text, BOT_TEXTS.originalGone);
});

test('keeps the buttons when the client is not set up or fails, so the press can be repeated', async (t) => {
  const notConfigured = await setupBot({ client: undefined as never });
  const failing = await setupBot({
    add: async () => {
      throw new TorrentClientError('unreachable', 'down');
    },
  });
  t.after(notConfigured.close);
  t.after(failing.close);

  notConfigured.repositories.settings.clear('torrentClient');
  await notConfigured.bot.handleUpdate(
    pressUpdate(folderData(notConfigured, '/data/Movies'), { text: MAGNET }),
  );
  await failing.bot.handleUpdate(
    pressUpdate(folderData(failing, '/data/Movies'), { text: MAGNET }),
  );

  assert.equal(
    notConfigured.callsTo('answerCallbackQuery')[0]?.payload.text,
    BOT_TEXTS.clientNotConfigured,
  );
  assert.equal(
    failing.callsTo('answerCallbackQuery')[0]?.payload.text,
    BOT_TEXTS.clientFailed(BOT_TEXTS.clientErrors.unreachable),
  );
  assert.equal(notConfigured.callsTo('editMessageText').length, 0);
  assert.equal(failing.callsTo('editMessageText').length, 0);
});

test('refreshes the buttons when the chosen folder was removed from DESTINATIONS', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  const removed = folderData(setup, '/data/TvShows');
  setup.repositories.destinations.sync(['/data/Movies']);

  await setup.bot.handleUpdate(pressUpdate(removed, { text: MAGNET }));

  const [refresh] = setup.callsTo('editMessageReplyMarkup');
  assert.deepEqual(
    keyboardOf(refresh?.payload ?? {}).map((row) => row.map((button) => button.text)),
    [['Movies'], [BOT_TEXTS.cancelButton]],
  );
  assert.equal(setup.callsTo('answerCallbackQuery')[0]?.payload.text, BOT_TEXTS.folderGone);
  assert.deepEqual(setup.added, []);
});

test('says so when the downloaded file is not a valid torrent', async (t) => {
  const setup = await setupBot({ fileBody: Buffer.from('not a torrent') });
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), ORIGINAL_DOCUMENT));
  assert.equal(setup.callsTo('editMessageText')[0]?.payload.text, BOT_TEXTS.invalidTorrent);
  assert.deepEqual(setup.added, []);
});

test('records added torrents in the history, but not duplicates', async (t) => {
  const setup = await setupBot();
  const duplicate = await setupBot({
    add: async () => ({ hash: 'abc', name: 'movie', duplicate: true }),
  });
  t.after(setup.close);
  t.after(duplicate.close);

  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), { text: MAGNET }));
  await duplicate.bot.handleUpdate(
    pressUpdate(folderData(duplicate, '/data/Movies'), { text: MAGNET }),
  );

  assert.deepEqual(setup.history(), [
    {
      hash: 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a',
      name: 'movie',
      download_dir: '/data/Movies',
      telegram_id: USER_ID,
      message_id: 11,
    },
  ]);
  assert.deepEqual(duplicate.history(), []);
});

test('offers only the folders the torrent client actually has', async (t) => {
  const setup = await setupBot({ existing: ['/data/TvShows'] });
  t.after(setup.close);
  await setup.bot.handleUpdate(documentUpdate());
  assert.deepEqual(
    keyboardOf(setup.callsTo('sendMessage')[0]?.payload ?? {}).map((row) => row.map((b) => b.text)),
    [['TvShows'], [BOT_TEXTS.cancelButton]],
  );
});

test('explains instead of showing buttons when the folders cannot be checked', async (t) => {
  const notConfigured = await setupBot();
  const unreachable = await setupBot({ checkFails: true });
  t.after(notConfigured.close);
  t.after(unreachable.close);
  notConfigured.repositories.settings.clear('torrentClient');

  for (const setup of [notConfigured, unreachable]) {
    await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }));
  }
  assert.equal(
    notConfigured.callsTo('sendMessage')[0]?.payload.text,
    BOT_TEXTS.clientNotConfigured,
  );
  assert.equal(
    unreachable.callsTo('sendMessage')[0]?.payload.text,
    BOT_TEXTS.foldersUnavailable(BOT_TEXTS.clientErrors.unreachable),
  );
  for (const setup of [notConfigured, unreachable]) {
    assert.equal(setup.callsTo('sendMessage')[0]?.payload.reply_markup, undefined);
  }
});

test("offers the client's default folder when none of the configured folders exist", async (t) => {
  const setup = await setupBot({ existing: [] });
  t.after(setup.close);
  await setup.bot.handleUpdate(messageUpdate({ text: MAGNET }));

  const [reply] = setup.callsTo('sendMessage');
  assert.equal(reply?.payload.text, BOT_TEXTS.noFoldersUseDefault);
  assert.deepEqual(
    keyboardOf(reply?.payload ?? {}).map((row) => row.map((b) => b.callback_data)),
    [['default'], ['cancel']],
  );
});

test("adds to the client's default folder and records where it went", async (t) => {
  const setup = await setupBot({ existing: [] });
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate('default', { text: MAGNET }));

  assert.deepEqual(setup.added[0]?.options, { label: 'mubble' });
  assert.equal(
    setup.callsTo('editMessageText')[0]?.payload.text,
    BOT_TEXTS.added('movie', BOT_TEXTS.defaultFolderButton),
  );
  assert.deepEqual(setup.history(), [
    {
      hash: 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a',
      name: 'movie',
      download_dir: '/downloads/complete',
      telegram_id: USER_ID,
      message_id: 11,
    },
  ]);
});

test('refreshes the buttons when the chosen folder disappeared from the disk', async (t) => {
  const setup = await setupBot({ existing: ['/data/Movies'] });
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/TvShows'), { text: MAGNET }));

  assert.deepEqual(
    keyboardOf(setup.callsTo('editMessageReplyMarkup')[0]?.payload ?? {}).map((row) =>
      row.map((b) => b.text),
    ),
    [['Movies'], [BOT_TEXTS.cancelButton]],
  );
  assert.equal(setup.callsTo('answerCallbackQuery')[0]?.payload.text, BOT_TEXTS.folderGone);
  assert.deepEqual(setup.added, []);
});

const HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';

const buttonData = (payload: Record<string, unknown> | undefined) =>
  keyboardOf(payload ?? {}).map((row) => row.map((button) => button.callback_data));

test('leaves a Move button under an added or already present torrent', async (t) => {
  const setup = await setupBot();
  const duplicate = await setupBot({
    add: async () => ({ hash: HASH, name: 'movie', duplicate: true }),
  });
  t.after(setup.close);
  t.after(duplicate.close);

  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), { text: MAGNET }));
  await duplicate.bot.handleUpdate(
    pressUpdate(folderData(duplicate, '/data/Movies'), { text: MAGNET }),
  );

  for (const { callsTo } of [setup, duplicate]) {
    assert.deepEqual(buttonData(callsTo('editMessageText')[0]?.payload), [[`move:${HASH}`]]);
  }
});

test('Move shows the existing folders and Cancel brings the Move button back', async (t) => {
  const setup = await setupBot({ existing: ['/data/TvShows'] });
  t.after(setup.close);
  const tvShows = folderData(setup, '/data/TvShows').slice('folder:'.length);

  await setup.bot.handleUpdate(pressUpdate(`move:${HASH}`));
  assert.deepEqual(buttonData(setup.callsTo('editMessageReplyMarkup')[0]?.payload), [
    [`moveto:${tvShows}:${HASH}`],
    [`movecancel:${HASH}`],
  ]);
  // Progress updates pause while the folder buttons are shown.
  assert.equal(setup.moveMenus.isOpen(HASH), true);

  await setup.bot.handleUpdate(pressUpdate(`movecancel:${HASH}`));
  assert.deepEqual(buttonData(setup.callsTo('editMessageReplyMarkup')[1]?.payload), [
    [`move:${HASH}`],
  ]);
  assert.equal(setup.moveMenus.isOpen(HASH), false);
  assert.deepEqual(setup.moved, []);
});

test('moves the torrent, updates the history and offers to move it again', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(folderData(setup, '/data/Movies'), { text: MAGNET }));
  const tvShows = folderData(setup, '/data/TvShows').slice('folder:'.length);

  setup.moveMenus.open(HASH);
  await setup.bot.handleUpdate(pressUpdate(`moveto:${tvShows}:${HASH}`));

  assert.equal(setup.moveMenus.isOpen(HASH), false);
  assert.deepEqual(setup.moved, [{ hash: HASH, downloadDir: '/data/TvShows' }]);
  const [, moved] = setup.callsTo('editMessageText');
  assert.equal(moved?.payload.text, BOT_TEXTS.added('movie', 'TvShows'));
  assert.deepEqual(buttonData(moved?.payload), [[`move:${HASH}`]]);
  assert.equal(setup.history()[0]?.download_dir, '/data/TvShows');
});

test('says so when the torrent was removed from the client before the move', async (t) => {
  const setup = await setupBot({ gone: true });
  t.after(setup.close);
  const movies = folderData(setup, '/data/Movies').slice('folder:'.length);
  await setup.bot.handleUpdate(pressUpdate(`moveto:${movies}:${HASH}`));
  assert.equal(setup.callsTo('editMessageText')[0]?.payload.text, BOT_TEXTS.torrentGone);
  assert.deepEqual(setup.moved, []);
});

test('refuses to move when there is nowhere to move to', async (t) => {
  const setup = await setupBot({ existing: [] });
  t.after(setup.close);
  await setup.bot.handleUpdate(pressUpdate(`move:${HASH}`));
  assert.equal(setup.callsTo('answerCallbackQuery')[0]?.payload.text, BOT_TEXTS.noFoldersToMove);
  assert.equal(setup.callsTo('editMessageReplyMarkup').length, 0);
});

test('refreshes the move buttons when the chosen folder disappeared', async (t) => {
  const setup = await setupBot({ existing: ['/data/Movies'] });
  t.after(setup.close);
  const movies = folderData(setup, '/data/Movies').slice('folder:'.length);
  const tvShows = folderData(setup, '/data/TvShows').slice('folder:'.length);

  await setup.bot.handleUpdate(pressUpdate(`moveto:${tvShows}:${HASH}`));

  assert.deepEqual(buttonData(setup.callsTo('editMessageReplyMarkup')[0]?.payload), [
    [`moveto:${movies}:${HASH}`],
    [`movecancel:${HASH}`],
  ]);
  assert.equal(setup.callsTo('answerCallbackQuery')[0]?.payload.text, BOT_TEXTS.folderGone);
  assert.deepEqual(setup.moved, []);
});

test('shows the folder icon on its button and in the result', async (t) => {
  const setup = await setupBot();
  t.after(setup.close);
  const movies = setup.repositories.destinations.list()[0];
  assert.ok(movies);
  setup.repositories.destinations.update(movies.id, { label: 'Movies', icon: '🎬' });

  await setup.bot.handleUpdate(documentUpdate());
  assert.deepEqual(
    keyboardOf(setup.callsTo('sendMessage')[0]?.payload ?? {}).map((row) => row.map((b) => b.text)),
    [['🎬 Movies'], ['TvShows'], [BOT_TEXTS.cancelButton]],
  );

  await setup.bot.handleUpdate(pressUpdate(`folder:${movies.id}`, { text: MAGNET }));
  assert.equal(
    setup.callsTo('editMessageText')[0]?.payload.text,
    BOT_TEXTS.added('movie', '🎬 Movies'),
  );
});

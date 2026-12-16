<p align="center">
  <img src="assets/logo.png" width="160" alt="mubbleTG logo">
</p>

# mubbleTG

Send a torrent to a Telegram bot, tap the folder it belongs in, and your torrent client downloads it right there.

- ✅ Send a `.torrent` file or a magnet link, then pick the download folder with a button
- ✅ Works with **Transmission**, **qBittorrent** and **Deluge**
- ✅ Folder buttons with your own labels, emoji icons and order
- ✅ Only folders that exist right now are offered; if none do, the client's default folder
- ✅ Move a torrent to another folder later with one button
- ✅ Progress, speed and time left right in the bot's message while a torrent downloads
- ✅ A reply when a download finishes, runs into an error or is removed from the client
- ✅ Free space on the folder buttons, and a warning on the folders a torrent won't fit in
- ✅ Spots torrents that are already in the client
- ✅ A history of everything added through the bot: folder, who sent it, progress and outcome, with an optional automatic cleanup
- ✅ Answers only the Telegram accounts you allow, and only in private chats
- ✅ Access requests: someone new sends `/start`, gets no answer, and shows up in the web UI for you to allow or block
- ✅ Buttons keep working after a restart
- ✅ A small web UI for the bot, the client connection, folders and users, with no restart needed
- ✅ Optional login for the web UI, with several admins
- ✅ Runs as one small Docker container; everything it keeps is a single SQLite file in a folder you mount
- ✅ Runs as your own user (`PUID`/`PGID`), with a health check

All three clients get the same features, with a few differences listed in [What works with each client](#what-works-with-each-client).

## Create your Telegram bot

1. Open [@BotFather](https://t.me/BotFather), send `/newbot` and pick a name and a username for the bot.
2. Copy the token BotFather gives you.
3. Open the mubbleTG web UI, go to **Connections → Telegram bot** and paste the token. It's checked with Telegram before it's saved.
4. Send `/start` to your bot. It doesn't answer yet, but you show up on the **Telegram users** page as an access request.
5. Allow the request there. The bot tells you that you have access.

Anyone else you want to let in does the same: they send `/start`, and you allow them. You can also add someone by Telegram ID, which you can find with [@userinfobot](https://t.me/userinfobot).

> [!WARNING]
> The bot answers only the accounts you allowed on the **Telegram users** page, and only in private chats. Anyone else gets no reply at all, so the bot doesn't reveal that it exists: their `/start` only shows up in the web UI as a request. A blocked account is ignored completely, `/start` included, and is never told about it.

> [!NOTE]
> The bot uses long polling: Telegram doesn't need to reach your server, so no public address or open port is needed for the bot.

## How to use it

| Do this                | And this happens                                                                                                                                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/start`               | The bot says what to send.                                                                                                                                                                                                                                                          |
| Send a `.torrent` file | The bot asks where to download it and shows the torrent's size: one button for each folder that exists right now, with its free space, plus **Cancel**. A folder the torrent won't fit in is marked ⚠️ but can still be chosen. Telegram lets bots download files only up to 20 MB. |
| Send a magnet link     | The same, for a link anywhere in a text message, but without the size: a magnet link doesn't carry it.                                                                                                                                                                              |
| Tap a folder           | The torrent goes to the client with that folder, and the message turns into `✅ name → folder` with a **Move** button. While it downloads, a last line shows the progress, speed and time left, like `⏳ 42% · 3.1 MB/s · ~12 min`. If the client already has it, the bot says so.  |
| Tap **Cancel**         | Nothing is added.                                                                                                                                                                                                                                                                   |
| Tap **Move**           | Buttons with the other folders; the client moves the files to the one you tap.                                                                                                                                                                                                      |
| Nothing, just wait     | Replies to the `✅` message: `🎉 Downloaded` when it's done, `⚠️ Download problem` with the error (once for each new error), or `🗑 Removed from the torrent client before it finished`. Torrents are checked once a minute.                                                         |

If none of the folders exist when you send a torrent, the bot offers the client's **Default folder** instead.

## What works with each client

|                                   |                Transmission                 |           qBittorrent            |          Deluge           |
| --------------------------------- | :-----------------------------------------: | :------------------------------: | :-----------------------: |
| Minimum version                   |                     4.1                     |               5.0                |            2.0            |
| URL to enter                      | `http://transmission:9091/transmission/rpc` | `http://qbittorrent:8080/api/v2` | `http://deluge:8112/json` |
| `.torrent` files and magnet links |                     ✅                      |                ✅                |            ✅             |
| Download into the chosen folder   |                     ✅                      |               ✅ ¹               |            ✅             |
| The client's default folder       |                     ✅                      |                ✅                |            ✅             |
| Move to another folder            |                     ✅                      |                ✅                |            ✅             |
| Check which folders exist         |                     ✅                      |                ✅                |            ✅             |
| Spot duplicates                   |                     ✅                      |                ✅                |            ✅             |
| Progress, speed and time left     |                     ✅                      |                ✅                |            ✅             |
| Free space on the folder buttons  |                     ✅                      |               ❌ ⁷               |            ✅             |
| Replies when finished or removed  |                     ✅                      |                ✅                |            ✅             |
| The error's text in the reply     |                    ✅ ²                     |               ❌ ³               |            ✅             |
| Mark added torrents               |              ✅ label `mubble`              |         ✅ tag `mubble`          |           ❌ ⁴            |
| Username and password             |                 ✅ optional                 |               ✅ ⁵               |      password only ⁶      |
| API key                           |                     ❌                      |             ✅ 5.2+              |            ❌             |

1. Automatic Torrent Management is turned off for that torrent, otherwise qBittorrent would ignore the folder.
2. Only errors on the client's side, such as a full disk or missing permissions. Tracker warnings don't stop a download, so they don't trigger a reply.
3. qBittorrent's API doesn't give the error's text, so the reply says `qBittorrent reported an error` or `Files are missing`.
4. Labels need Deluge's Label plugin.
5. Leave them empty only if qBittorrent skips authentication for mubbleTG's address. With an API key, the username and password aren't used.
6. The Web UI password. If the Web UI isn't connected to a daemon, mubbleTG connects it to the first one in its Connection Manager.
7. qBittorrent's API reports free space only for the disk of its default folder, not for any folder, so the buttons show none.

The URL is the client's API address, not the page you open in the browser. If it's wrong, the **Connections** page tells you how it should end.

## The web UI

- **Torrent history**, the start page: every torrent added through the bot, newest first, 100 at a time. It shows the folder, who sent it and the status: progress, speed and time left while it downloads (asked of the client when you open the page), then how long it took or that it was removed. Times are shown in your browser's time zone. **Auto cleanup** removes old entries once a day, week or month and keeps the newest ones (1000 by default); it's off until you turn it on, and **Clean up now** does the same at once, after a confirmation. Entries of torrents still downloading are never removed.
- **Connections**: the bot token and the torrent client connection. Both are checked before they're saved, and the status shows whether they answer right now. When you pick a client, the form shows its URL example and minimum version.
- **Destinations**: the folders from `DESTINATIONS`, in the order of the bot's buttons. Give each one a label (the folder's name by default) and an optional emoji icon, move them up and down, and see whether each folder exists and how much space is free there. The torrent client checks that from its own side, because it's the one writing there.
- **Telegram users**: who may use the bot. Access requests from `/start` wait at the top, and the menu shows how many: allow one under a name you choose, block it or delete it. Allowed users can be blocked and blocked ones allowed again. Deleting a user or a request lets them ask again with `/start`. Up to 1000 requests can wait; more aren't recorded. You can also add someone by Telegram ID.
- **Web admins**: who may sign in to the web UI when `AUTH_ENABLED=true`. The main admin comes from environment variables and can't be changed or deleted here.

Tokens, passwords and API keys are never shown in the web UI after they're saved.

<table>
  <tr>
    <td width="33%"><img src="assets/screenshots/login.png" width="100%" alt="Sign-in page"></td>
    <td width="33%"><img src="assets/screenshots/torrent-history.png" width="100%" alt="Torrent history page"></td>
    <td width="33%"><img src="assets/screenshots/connections.png" width="100%" alt="Connections page"></td>
  </tr>
  <tr>
    <td width="33%"><img src="assets/screenshots/destinations.png" width="100%" alt="Destinations page"></td>
    <td width="33%"><img src="assets/screenshots/web-admins.png" width="100%" alt="Web admins page"></td>
    <td width="33%"></td>
  </tr>
</table>

## Configuration via Docker Compose variables

| KEY                   |       MANDATORY        | VALUE                                                                                                                                                                            |
| --------------------- | :--------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_URL`          |           ✅           | Address of the web UI exactly as you open it in the browser, e.g. `https://mubble.example.com`. Forms are accepted only from this address.                                       |
| `DESTINATIONS`        |           ✅           | Download folders, comma-separated, as absolute paths **as the torrent client sees them**, e.g. `/downloads/movies,/downloads/tv`. To add or remove one, change this and restart. |
| `AUTH_ENABLED`        |           ❌           | `true` to require a login for the web UI. Default `false`: the web UI is open to anyone who can reach it, and a warning is logged at start.                                      |
| `ADMIN_USERNAME`      | if `AUTH_ENABLED=true` | Username of the main admin.                                                                                                                                                      |
| `ADMIN_PASSWORD_HASH` | if `AUTH_ENABLED=true` | Password hash of the main admin, see [Web UI login](#web-ui-login).                                                                                                              |
| `COOKIE_SECURE`       |           ❌           | `true` when the web UI is served over HTTPS, so the login cookie is never sent over plain HTTP. Default `false`.                                                                 |
| `PUID` / `PGID`       |           ❌           | User and group that own `./data` and run the service. Default `1000`.                                                                                                            |
| `PORT`                |           ❌           | Port of the web UI inside the container. Default `3000`.                                                                                                                         |
| `LOG_LEVEL`           |           ❌           | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`. Default `info`.                                                                                                  |

Everything else (the bot token, the torrent client, folder labels and icons, Telegram users, web admins) is set in the web UI and kept in the database.

The database is a file in the container's `/app/data` folder. Mount any folder of yours there, for example `/srv/mubble-tg:/app/data`: it's handed to `PUID:PGID` at start, so it can be new and empty.

## Docker Compose example

```yaml
services:
  mubble-tg:
    build: .
    container_name: mubble-tg
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data # any folder of yours on the left: the database is kept there
    environment:
      PUID: 1000
      PGID: 1000
      PUBLIC_URL: http://localhost:3000
      DESTINATIONS: /downloads/movies,/downloads/tv
      AUTH_ENABLED: "false"
      # ADMIN_USERNAME: admin
      # ADMIN_PASSWORD_HASH: "$$argon2id$$v=19$$..."
      COOKIE_SECURE: "false"
      LOG_LEVEL: info
    # networks:
    #   - torrent # the same network as the torrent client

# networks:
#   torrent:
#     external: true
```

To start it, clone this repository, set `PUBLIC_URL` and `DESTINATIONS` in `docker-compose.yml` and run:

```sh
docker compose up -d --build
```

Then open the web UI and add the bot token and the torrent client on **Connections**. After that, send `/start` to the bot and allow yourself on **Telegram users**.

## Web UI login

1. Get the password hash:

   ```sh
   docker compose run --rm mubble-tg node scripts/get-password-hash.ts 'your password'
   ```

   It prints the hash twice: for a `.env` file and for `docker-compose.yml`.

   Any argon2id hash in the standard encoded form works, so you can also make it yourself, for example with Node's built-in argon2 (Node 24.7 or newer):

   ```sh
   node -e '
   const { argon2Sync, randomBytes } = require("node:crypto");
   const salt = randomBytes(16);
   const hash = argon2Sync("argon2id", { message: process.argv[1], nonce: salt, parallelism: 1, tagLength: 32, memory: 19456, passes: 2 });
   const b64 = (bytes) => bytes.toString("base64").replace(/=+$/, "");
   console.log(`$argon2id$v=19$m=19456,t=2,p=1$${b64(salt)}$${b64(hash)}`);
   ' 'your password'
   ```
2. Set `AUTH_ENABLED: "true"`, `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`, and restart.
3. More admins can be added on the **Web admins** page. After signing in, an admin stays signed in for 30 days.

> [!NOTE]
> In `docker-compose.yml` every `$` in the hash has to be doubled (`$$`), or Compose treats it as a variable. The line printed for `docker-compose.yml` already has them doubled.

## Notes

> [!NOTE]
> `DESTINATIONS` are paths inside the **torrent client's** container. If Transmission has `/storage/media` mounted as `/data`, use `/data/Movies`, not `/storage/media/Movies`. mubbleTG itself doesn't need your media folders mounted.

> [!NOTE]
> Put mubbleTG in the same Docker network as the torrent client, so the client's URL can use its container name, like `http://transmission:9091/transmission/rpc`.

> [!NOTE]
> If the web UI refuses to save forms, check that `PUBLIC_URL` matches the address in your browser exactly, including the scheme and the port.

> [!TIP]
> Everything mubbleTG keeps is in the folder mounted at `/app/data`. Database updates are applied by themselves when a new version starts. Docker checks `/health` every 30 seconds, so `docker ps` shows whether the service is healthy.

## License

[MIT](LICENSE)

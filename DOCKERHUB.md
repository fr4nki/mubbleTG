# mubbleTG

Send a torrent to a Telegram bot, tap the folder it belongs in, and your torrent client downloads it right there. Works with Transmission, qBittorrent and Deluge, with a small web UI for the bot, the client, the folders and who may use the bot.

Documentation, screenshots and the source code: **[github.com/fr4nki/mubbleTG](https://github.com/fr4nki/mubbleTG)**

## Quick start

```yaml
services:
  mubble-tg:
    image: fr4nki/mubbletg:latest
    container_name: mubble-tg
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    environment:
      PUBLIC_URL: http://localhost:3000
      DESTINATIONS: /downloads/movies,/downloads/tv
```

Run `docker compose up -d` and open the web UI: add the bot token and the torrent client on **Connections**, then send `/start` to the bot and allow yourself on **Telegram users**. All the settings are in the [README](https://github.com/fr4nki/mubbleTG#readme).

## Tags

`latest` is the newest release, `1` the newest 1.x, `1.0` the newest 1.0.x, and `1.0.0` exactly that version. Built for `linux/amd64` and `linux/arm64`. The same image is also at `ghcr.io/fr4nki/mubbletg`.

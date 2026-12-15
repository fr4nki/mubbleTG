#!/bin/sh
# Like linuxserver images: started as root, it hands the data folder to PUID:PGID and runs the
# command as that user. Started as another user (compose `user:`), it just runs the command.
set -e

DATA_DIR=/app/data

if [ "$(id -u)" = '0' ]; then
  PUID="${PUID:-1000}"
  PGID="${PGID:-1000}"
  mkdir -p "$DATA_DIR"
  chown -R "$PUID:$PGID" "$DATA_DIR"
  exec su-exec "$PUID:$PGID" "$@"
fi

exec "$@"

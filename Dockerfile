# Same Node as .nvmrc and "engines": .npmrc sets engine-strict, so npm ci refuses any other version.
FROM node:26.15.0-alpine

# su-exec lets the entrypoint drop from root to PUID:PGID.
RUN apk add --no-cache su-exec

WORKDIR /app

# Node runs the TypeScript sources as they are, so there is no build step: runtime dependencies only.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY src ./src
COPY scripts ./scripts
# The service runs as PUID:PGID, not root: files copied with a strict umask must still be readable.
RUN chmod a+r package.json package-lock.json .npmrc && chmod -R a+rX src scripts
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/mubble-entrypoint

ENV PORT=3000 \
    DATABASE_PATH=/app/data/app.db

EXPOSE 3000
VOLUME /app/data

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1

ENTRYPOINT ["mubble-entrypoint"]
CMD ["node", "src/main.ts"]

# syntax=docker/dockerfile:1

# ---- build ----
FROM node:26-slim AS builder
WORKDIR /app
# Bun is the package manager; Next itself builds and runs on Node.
COPY --from=oven/bun:1.4.5 /usr/local/bin/bun /usr/local/bin/bun

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN mkdir -p public && bun run build

# ---- run ----
FROM node:26-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    DATABASE_PATH=/data/mcu.db

# Standalone output = minimal server + only the node_modules it needs.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

RUN mkdir -p /data && chown node:node /data
VOLUME /data

# Official node images ship an unprivileged `node` user (uid 1000).
USER node
EXPOSE 3000
CMD ["node", "server.js"]

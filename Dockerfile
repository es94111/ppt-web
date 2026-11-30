# syntax=docker/dockerfile:1

# ---- Dependencies ----
FROM node:26-bookworm-slim AS deps
# Prisma needs libssl at engine load time.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
# Resolve Prisma's native schema engine while the build has network access.
RUN CHECKPOINT_DISABLE=1 ./node_modules/.bin/prisma --version

# ---- Builder ----
FROM node:26-bookworm-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# `next build` runs `prisma generate` first (see package.json build script).
# DATABASE_URL is only needed at runtime, not for the build.
ENV NEXT_TELEMETRY_DISABLED=1
# Fast-fail gate: `next build` re-checks types itself (via `experimental.useTypeScriptCli`,
# needed for the TypeScript 7 native compiler), but that's bundled inside the ~15s build.
# Running `tsc --noEmit` here first fails a broken build in ~2s instead.
RUN npm run typecheck
RUN npm run build

# ---- Production dependencies ----
FROM builder AS production-deps
# The build has already generated Prisma Client. Prune development tools
# without fetching packages or rerunning lifecycle scripts.
RUN --network=none npm prune --omit=dev --ignore-scripts --offline --no-audit

# ---- Runner ----
FROM node:26-bookworm-slim AS runner
# Apply available Debian security updates to packages inherited from the base image.
# Prisma needs libssl at engine load time.
RUN apt-get update && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
# The production image only runs `node`; npm/npx/corepack are unused here and
# ship their own bundled, periodically-vulnerable dependencies (undici, tar, …).
# Drop them so the container scan stays clean. Prisma is invoked via its local bin.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV CHECKPOINT_DISABLE=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Run as an unprivileged user.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Standalone server + static assets produced by `output: "standalone"`.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Ship runtime dependencies including the Prisma CLI for startup migrations.
# Prisma 7 reads the datasource URL from prisma.config.ts (no longer from schema).
COPY --from=production-deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts

# Prisma declares TypeScript as an optional peer, so it can survive npm prune.
# The native compiler is only needed for type-checking and bundles a Go runtime.
RUN rm -rf ./node_modules/typescript ./node_modules/@typescript \
  ./node_modules/.bin/tsc ./node_modules/.bin/tsserver

USER nextjs
# Check the packaged engine and client, and catch development tools in the final image.
RUN --network=none ./node_modules/.bin/prisma --version \
  && node -e 'require("@prisma/client")' \
  && test ! -e node_modules/typescript \
  && test ! -e node_modules/oxlint \
  && test ! -e node_modules/vitest
EXPOSE 3000

CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node server.js"]

# syntax=docker/dockerfile:1
# =============================================================================
#  SWOP Marketplace Web — production image (Next.js 15 App Router)
#
#  Build context is frontend/ (docker compose does this for you):
#      docker build -t swop/web:latest \
#        --build-arg NEXT_PUBLIC_API_URL=https://swop.ciphercall.dev \
#        --build-arg NEXT_PUBLIC_APP_URL=https://swop.ciphercall.dev \
#        --build-arg NEXT_PUBLIC_IGNORE_BUILD_ERROR=true .
#
#  NEXT_PUBLIC_* values are INLINED AT BUILD TIME by Next.js (they are also
#  baked into the edge middleware bundle). They are therefore build args, not
#  runtime env: changing one requires a rebuild.
#
#  `npm run build` fetches the Figtree/Roboto Google fonts used by
#  app/layout.tsx and app/(auth)/layout.tsx, so the builder stage needs egress.
#
#  No secrets are baked in: .dockerignore excludes .env*, .git and node_modules.
# =============================================================================

# -----------------------------------------------------------------------------
# 1. Dependencies (full install: typescript/eslint/tailwind are build-time deps)
# -----------------------------------------------------------------------------
FROM node:22-bookworm AS deps

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# -----------------------------------------------------------------------------
# 2. Build
# -----------------------------------------------------------------------------
FROM node:22-bookworm AS builder

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

# --- public runtime configuration (inlined into the client bundles) ---------
ARG NEXT_PUBLIC_API_URL=https://swop.ciphercall.dev
ARG NEXT_PUBLIC_APP_URL=https://swop.ciphercall.dev
# next.config.ts uses this to ignore TypeScript/ESLint errors during `next
# build` (the upstream codebase has known type errors; the same flag was used
# in production before this image existed).
ARG NEXT_PUBLIC_IGNORE_BUILD_ERROR=true
# Public (non-secret) Privy app id. Blank -> keyless demo mode where /login
# renders but no Privy session can be created. The Privy server secret is
# intentionally NOT a build arg.
ARG NEXT_PUBLIC_PRIVY_APP_ID=
# Optional third-party public keys (blank by default; see deploy/.env.example).
ARG NEXT_PUBLIC_ALCHEMY_ETH_API_KEY=
ARG NEXT_PUBLIC_ALCHEMY_POLYGON_API_KEY=
ARG NEXT_PUBLIC_ALCHEMY_BASE_API_KEY=
ARG NEXT_PUBLIC_ALCHEMY_ETH_URL=
ARG NEXT_PUBLIC_ALCHEMY_POLYGON_URL=
ARG NEXT_PUBLIC_ALCHEMY_BASE_URL=
ARG NEXT_PUBLIC_ALCHEMY_SOLANA_URL=
ARG NEXT_PUBLIC_ETHERSCAN_API_KEY_TOKEN=
ARG NEXT_PUBLIC_POLYGONSCAN_API_KEY_TOKEN=
ARG NEXT_PUBLIC_BASESCAN_API_KEY_TOKEN=
ARG NEXT_PUBLIC_QUICKNODE_SOLANA_URL=
ARG NEXT_PUBLIC_MORALIS_API_KEY=
ARG NEXT_PUBLIC_COIN_RANKING_API_KEY=
ARG NEXT_PUBLIC_SOLSCAN_API_KEY=
ARG NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
ARG NEXT_PUBLIC_WALLET_PRIVATE_KEY=
ARG NEXT_PUBLIC_AGENT_EMAILS=
ARG RPC_URL=

ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    NEXT_PUBLIC_IGNORE_BUILD_ERROR=${NEXT_PUBLIC_IGNORE_BUILD_ERROR} \
    NEXT_PUBLIC_PRIVY_APP_ID=${NEXT_PUBLIC_PRIVY_APP_ID} \
    NEXT_PUBLIC_ALCHEMY_ETH_API_KEY=${NEXT_PUBLIC_ALCHEMY_ETH_API_KEY} \
    NEXT_PUBLIC_ALCHEMY_POLYGON_API_KEY=${NEXT_PUBLIC_ALCHEMY_POLYGON_API_KEY} \
    NEXT_PUBLIC_ALCHEMY_BASE_API_KEY=${NEXT_PUBLIC_ALCHEMY_BASE_API_KEY} \
    NEXT_PUBLIC_ALCHEMY_ETH_URL=${NEXT_PUBLIC_ALCHEMY_ETH_URL} \
    NEXT_PUBLIC_ALCHEMY_POLYGON_URL=${NEXT_PUBLIC_ALCHEMY_POLYGON_URL} \
    NEXT_PUBLIC_ALCHEMY_BASE_URL=${NEXT_PUBLIC_ALCHEMY_BASE_URL} \
    NEXT_PUBLIC_ALCHEMY_SOLANA_URL=${NEXT_PUBLIC_ALCHEMY_SOLANA_URL} \
    NEXT_PUBLIC_ETHERSCAN_API_KEY_TOKEN=${NEXT_PUBLIC_ETHERSCAN_API_KEY_TOKEN} \
    NEXT_PUBLIC_POLYGONSCAN_API_KEY_TOKEN=${NEXT_PUBLIC_POLYGONSCAN_API_KEY_TOKEN} \
    NEXT_PUBLIC_BASESCAN_API_KEY_TOKEN=${NEXT_PUBLIC_BASESCAN_API_KEY_TOKEN} \
    NEXT_PUBLIC_QUICKNODE_SOLANA_URL=${NEXT_PUBLIC_QUICKNODE_SOLANA_URL} \
    NEXT_PUBLIC_MORALIS_API_KEY=${NEXT_PUBLIC_MORALIS_API_KEY} \
    NEXT_PUBLIC_COIN_RANKING_API_KEY=${NEXT_PUBLIC_COIN_RANKING_API_KEY} \
    NEXT_PUBLIC_SOLSCAN_API_KEY=${NEXT_PUBLIC_SOLSCAN_API_KEY} \
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=${NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} \
    NEXT_PUBLIC_WALLET_PRIVATE_KEY=${NEXT_PUBLIC_WALLET_PRIVATE_KEY} \
    NEXT_PUBLIC_AGENT_EMAILS=${NEXT_PUBLIC_AGENT_EMAILS} \
    RPC_URL=${RPC_URL}

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build \
    && test -f .next/BUILD_ID

# Drop devDependencies (typescript, eslint, tailwind, ...) from the runtime
# node_modules. `next start` loads next.config.ts through SWC (bundled in next),
# so typescript is not needed at runtime.
RUN npm prune --omit=dev --no-audit --no-fund

# -----------------------------------------------------------------------------
# 3. Runtime: `next start` (Next.js server + middleware + app/api routes)
# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="swop/web" \
      org.opencontainers.image.description="SWOP Marketplace web app (Next.js 15)" \
      org.opencontainers.image.revision="${GIT_SHA}"

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

WORKDIR /app

COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=node:node /app/tsconfig.json ./tsconfig.json

# The image optimizer writes resized images under .next/cache at runtime.
RUN mkdir -p .next/cache/images && chown -R node:node .next/cache

USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/login',r=>{r.resume();process.exit(r.statusCode<500?0:1)}).on('error',()=>process.exit(1))"

CMD ["./node_modules/.bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]

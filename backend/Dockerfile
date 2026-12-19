# syntax=docker/dockerfile:1
# =============================================================================
#  SWOP Marketplace API — production image
#
#    Node 18 · Express 4 · socket.io (same HTTP server) · Mongoose 6 · ioredis
#
#  Build context is backend/ (docker compose does this for you):
#      docker build -t swop/api:latest .
#
#  The previous Dockerfile ended with `npm run dev` (nodemon) and used
#  `npm install --only=production`; this one installs from the lockfile and runs
#  `node src/server.js` directly. Commented-out PM2 keys were removed too.
#
#  Secrets are NOT part of the image: .dockerignore excludes .env*, certs/,
#  serviceAccountConfig/, credentials*.json, purchaseCredential*.json, logs/
#  and uploads/. They are injected at runtime (compose env_file / fleet).
# =============================================================================
FROM node:18-bookworm-slim

ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="swop/api" \
      org.opencontainers.image.description="SWOP Marketplace API (Express + socket.io)" \
      org.opencontainers.image.revision="${GIT_SHA}"

ENV NODE_ENV=production \
    PORT=3000 \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

# Native build toolchain (node-gyp for canvas / secp256k1 / keccak / bufferutil
# when no prebuilt binary matches) + the cairo / pango / jpeg / gif / rsvg
# runtime libraries required by `canvas` (QR-code rendering) and `jimp`.
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        build-essential python3 pkg-config \
        libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev \
        librsvg2-dev libpng-dev libpixman-1-dev \
        ca-certificates; \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# package-lock.json is lockfileVersion 3 and in sync with package.json, so
# `npm ci --omit=dev` is deterministic (devDependencies: jest/eslint/nodemon are
# not installed in the runtime image).
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# Application source (src/, public/, views/, passModels/, root assets).
COPY --chown=node:node . .

# Writable runtime directories:
#   logs/     winston rotating error logs (stdout is captured by docker too)
#   uploads/  multer temp uploads          -> named volume swop-uploads
#   passes/   generated .pkpass artifacts  -> named volume swop-passes
RUN set -eux; \
    mkdir -p logs uploads passes; \
    chown node:node /app logs uploads passes; \
    printf '%s\n' "${GIT_SHA}" > .git-sha; \
    chown node:node .git-sha

# Unprivileged runtime user (files above are owned by node).
USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/api/health',r=>{r.resume();process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"

CMD ["node", "src/server.js"]

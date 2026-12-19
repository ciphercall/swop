# SWOP Marketplace

Generalized monorepo for the SWOP Marketplace demo:

- `backend/` — Express 4 API with socket.io, Mongoose (MongoDB), optional Redis cache, optional Supabase Postgres (redeem links)
- `frontend/` — Next.js 15 web application (`desktop-app` historically) backed by Privy auth and third-party wallet/data providers
- `deploy/` — Docker/fleet deployment layer (compose + nginx + env template), see [`deploy/README.md`](deploy/README.md)

## Local development

```bash
# backend
cd backend && npm ci && cp ../deploy/.env.example .env && npm run dev   # or node src/server.js

# frontend
cd frontend && npm ci && cp ../deploy/.env.example .env.local && npm run dev
```

Set `MONGODB_URI` (and optionally `REDIS_URL`) in the environment. Third-party keys are optional; features needing them fail gracefully.

## Fleet deployment

The on-demand fleet builds both images from `backend/Dockerfile` and `frontend/Dockerfile`, renders `deploy/.env.example` → `deploy/.env`, and exposes everything behind one hostname and nginx (`deploy/nginx.conf`).

- Health: `GET /api/health` → `200 {"ok":true}`
- Health-gated features require configured third-party credentials (see `deploy/README.md`)

## Notes

- All production credentials, service-account JSONs, signing certificates and local `.env` files are excluded from this repository.
- Demo deployments run with blank third-party keys; the API and public pages work, while Privy/wallet features require real keys.

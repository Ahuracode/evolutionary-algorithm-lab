# EvoOpt Commercial (v6) — sellable product layer

Brand: **EvoOpt** — business optimisation by evolution. The open lab stays
free/demo on GitHub Pages; the commercial server adds accounts, tenants,
billing and admin.

## What is real in v6
- Email/password auth: scrypt hashing, hashed session cookies (HttpOnly,
  SameSite=Lax, Secure in production), HS256 JWT for API clients, CSRF
  double-submit on cookie mutations, rate limits on auth + per-org runs.
- Organisations/tenants: every member/key/usage/audit/invoice query is
  org-scoped; roles admin/manager/viewer enforced server-side (viewer
  cannot run, only admin manages members/keys/billing); platform-admin
  flag for the operator panel at `/admin`.
- API keys: shown once, stored SHA-256 hashed, revocable, plan-limited.
- Billing: Free $0 (50 runs/mo, 2 seats, 1 key), Pro $29 (2,000 runs,
  10 seats, 5 keys), Team $99 (20,000 runs, 100 seats, 25 keys). Usage
  metering per optimisation run; quota/seat/key limits return HTTP 402.
  Stripe Checkout + signature-verified webhooks (checkout completed,
  subscription deleted, invoice paid/failed) are implemented and
  env-configured; without keys checkout honestly returns 501.
- Email verification + password reset tokens (hashed, expiring, single
  use); SMTP via env, console fallback in dev.
- Database: SQLite (node:sqlite, WAL) default at `DATABASE_PATH`;
  schema in `migrations/001_init.sql`, Postgres equivalent in
  `docs/db/postgres.sql`. Backup `npm run backup`, restore
  `npm run restore -- backups/<file>.db`.
- Deployment: Dockerfile + docker-compose, `/healthz` + `/readyz`,
  structured JSON logs, security headers/CSP, CORS allow-list env.
- Landing + pricing + 3-step onboarding FA/EN at `/`, lab at `/app`
  (and `index.html` on Pages), admin panel at `/admin`.

## Run it
```bash
npm ci && npm run build
JWT_SECRET=$(openssl rand -hex 32) npm run seed   # demo org (change password!)
JWT_SECRET=... node server.mjs                     # http://localhost:8787
# or: JWT_SECRET=... docker compose up --build
```

## Honest limits
No revenue/sales are claimed. Stripe, SMTP, domain and hosting need owner
accounts (see OWNER-CHECKLIST.md). Legal templates need lawyer review.
SQLite suits a single instance; move to Postgres for multi-instance.

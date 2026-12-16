# Deployment guides
Common env: see `.env.example`. Always set JWT_SECRET, APP_URL, CORS_ORIGIN,
and a persistent volume for DATABASE_PATH (/data/app.db).

## Docker / VPS
```bash
git clone https://github.com/Ahuracode/evolutionary-algorithm-lab && cd evolutionary-algorithm-lab
JWT_SECRET=$(openssl rand -hex 32) docker compose up -d --build
docker compose exec evoopt node scripts/seed-demo.mjs   # then change password
```
Put Caddy/Nginx/Cloudflare in front for TLS; proxy to 127.0.0.1:8787.
Backup cron: `docker compose exec evoopt node scripts/backup.mjs`.

## Railway
New project → deploy from GitHub repo (Dockerfile auto-detected) → add a
Volume mounted at /data → set env vars → generate domain → set APP_URL to it.

## Render
New Web Service → Docker runtime → add Disk at /data → env vars →
health check path /healthz.

## Cloudflare
Pages hosts the static lab demo (already live). The commercial server needs
a container/VM (Cloudflare Containers or a VPS behind Cloudflare DNS/proxy);
point DNS at the host, enable Full (Strict) TLS, set APP_URL accordingly.
Stripe webhooks must reach /api/v1/billing/webhook publicly over HTTPS.

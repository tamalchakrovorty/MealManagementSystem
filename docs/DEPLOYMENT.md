# Deployment

Ways to run MMS in production. Pick whichever fits your environment.

## Requirements

- Node.js **20.9+** (or Docker)
- PostgreSQL 14+ / CockroachDB
- A way to send email (SMTP) for OTP verification and password reset
- HTTPS in front of the app

## Environment

Copy `.env.example` to `.env.local` (or set environment variables) and fill in:

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `DATABASE_URL` | Yes | PostgreSQL/CockroachDB connection string |
| `JWT_SECRET` | Yes | `openssl rand -hex 32` — never the dev default |
| `APP_URL` | Recommended | Public HTTPS origin (used for OAuth redirects) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Prod | OTP email delivery |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional | Google login |
| `SSL_CERT_PATH` | Optional | CA cert for managed DB TLS |
| `DB_SSL_INSECURE` | Optional | `1` disables DB TLS verification (not recommended) |

## Database setup

```bash
psql "$DATABASE_URL" -f db/schema.sql      # schema
npm run db:migrate                          # migrations (idempotent)
psql "$DATABASE_URL" -f db/seed.sql         # optional fictional demo data
```

## Option A — Docker (simplest)

```bash
JWT_SECRET="$(openssl rand -hex 32)" docker compose -f docker/docker-compose.yml up --build -d
```

Brings up PostgreSQL + the app on port `3000`. The schema is applied on first
boot. For email/Google, export the corresponding variables first (or use an
`.env` file next to `docker/docker-compose.yml`).

## Option B — VPS with systemd

```ini
# /etc/systemd/system/mms.service
[Unit]
Description=MMS (Next.js)
After=network.target postgresql.service

[Service]
Type=simple
User=www
Group=www
WorkingDirectory=/var/www/mms
Environment=NODE_ENV=production
EnvironmentFile=/var/www/mms/.env.local
ExecStart=/usr/bin/npx next start -p 3000 -H 127.0.0.1
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
npm ci && npm run build
sudo systemctl daemon-reload
sudo systemctl enable --now mms
```

Put Nginx/Caddy in front for TLS and proxy to `127.0.0.1:3000`.

## Option C — Vercel

1. Import the repository in Vercel.
2. Add all environment variables.
3. Deploy. Run `npm run db:migrate` against your production database once.

> Note: use a serverless-friendly Postgres (e.g. Neon, Supabase, CockroachDB
> Cloud). Set `SSL_CERT_PATH`/TLS settings as needed.

## Reverse proxy / HTTPS

Terminate TLS at Nginx, Caddy, or your cloud provider and forward to the app.
Set `APP_URL` to the public HTTPS URL so OAuth redirects and cookies behave
correctly. The session cookie is `Secure` when `NODE_ENV=production`.

## Backups

- Schedule `pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip > backup.sql.gz`.
- Keep several generations; test restores periodically.

## Upgrades

```bash
git pull
npm ci
npm run db:migrate
npm run build
sudo systemctl restart mms   # or: docker compose -f docker/docker-compose.yml up --build -d
```

## Production checklist

See the checklist in [SECURITY.md](../.github/SECURITY.md).
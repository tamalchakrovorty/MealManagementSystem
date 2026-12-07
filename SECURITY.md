# Security

This document describes how MMS handles authentication/authorization and how to
deploy it safely.

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Contact the
maintainers privately and give a reasonable amount of time to fix it before
disclosure.

## Authentication

- Passwords are hashed with **bcrypt** (cost 10).
- Sessions are signed **JWT (HS256)** tokens stored in an `httpOnly`,
  `SameSite=Lax` cookie. The cookie is `Secure` when `NODE_ENV=production`.
- `JWT_SECRET` must be at least 32 random characters. In production the app
  **refuses** to sign tokens if the secret is missing, weak, or still the
  development default.
- Email verification and password reset use 6-digit OTPs that are HMAC-hashed,
  expire after 10 minutes, allow 5 attempts, and are rate limited.
- Google login uses a server-issued `state` cookie to prevent login CSRF.

## Authorization

Every API route that touches mess data verifies the caller's active membership
in **that** mess (via `requireMessMembership`), and admin actions additionally
require the `manager` or `moderator` role.

## Rate limiting

Login, registration, OTP send/verify, password reset and mess joins are throttled
using a DB-backed counter (`rate_limits` table, see
`src/db/migrations/002_security.sql`). If the database is unavailable the limiter
degrades to a per-process in-memory counter.

## Uploads

Avatar uploads are limited to 2 MB and validated by **magic bytes** (JPEG / PNG /
WebP), not just the client-supplied MIME type.

## Headers

`next.config.ts` sets a Content-Security-Policy, HSTS, `X-Frame-Options: DENY`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy` and `Permissions-Policy`.

## Production checklist

1. `JWT_SECRET` = `openssl rand -hex 32` (never the dev value).
2. Set `APP_URL` to the real HTTPS origin.
3. Serve over HTTPS.
4. Run `npm run db:migrate` so the security tables exist.
5. Configure `SMTP_*` so verification/reset emails are delivered.
6. For CockroachDB Cloud, set `SSL_CERT_PATH` (do not set `DB_SSL_INSECURE`).
7. Keep dependencies patched (`npm audit`).
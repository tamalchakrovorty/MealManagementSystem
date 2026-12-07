# Architecture

A high-level map of how MMS is put together. Useful for contributors and for
anyone self-hosting or extending it.

## Overview

MMS is a full-stack **Next.js (App Router)** application. The server handles both
rendering (React Server Components) and the REST API under `src/app/api`. All
state lives in **PostgreSQL** (or CockroachDB); there is no external ORM — queries
are parameterized SQL via `pg`.

```text
Browser ──HTTP──▶ Next.js (RSC + /api routes) ──pg──▶ PostgreSQL / CockroachDB
                        │
                        ├─ JWT session cookie (httpOnly)
                        ├─ SMTP (OTP emails)
                        └─ Google OAuth (optional)
```

## Tech stack

| Layer      | Choice                                      |
| ---------- | ------------------------------------------- |
| Framework  | Next.js 16 (App Router, RSC), React 19      |
| Language   | TypeScript                                  |
| Styling    | Tailwind CSS 4, shadcn/ui, Lucide icons     |
| Database   | PostgreSQL / CockroachDB via `pg`           |
| Auth       | Custom JWT (`jose`) + bcrypt + OTP email    |
| Export     | ExcelJS                                     |
| Validation | Hand-written validators (`src/lib/validation.ts`) |
| Rate limit | DB-backed counters (`rate_limits` table)    |

## Folder map

```text
src/
├── app/
│   ├── (auth)/            # login, register, find-account (public)
│   ├── (dashboard)/       # authenticated pages (admin + user)
│   └── api/               # REST endpoints
├── components/            # shared + ui components
├── lib/                   # auth, db, validation, rate-limit, otp, mail, export
└── __tests__/             # Jest tests
db/                        # schema.sql, seed.sql, migrations/
scripts/                   # setup.sh, migrate.sh
docs/                      # this file + API, user guide, deployment
```

## Data model

Core tables (see `db/schema.sql` for the full definition):

| Table            | Purpose |
| ---------------- | ------- |
| `users`          | Accounts (email/phone, bcrypt hash, `email_verified`) |
| `profiles`       | Display name, phone, avatar (1:1 with `users`) |
| `messes`         | A mess/household with a unique `mess_code` |
| `memberships`    | User↔mess link with `role` (`manager`/`moderator`/`member`) and `status` |
| `menus`          | Per-day breakfast/lunch/dinner |
| `meal_entries`   | Per-user, per-slot quantities (incl. guest meals) |
| `deposits`       | Money put in for bazar |
| `bazar_expenses` | Shopping expenses |
| `bazar_duties`   | Assigned bazar rotation |
| `requests`       | Join / leave / meal-off / guest-meal / stock-access workflow |
| `notices`, `notifications`, `contacts`, `freezer_stock`, `events` | Mess features |
| `email_otps`     | Hashed, expiring OTPs |
| `rate_limits`    | Sliding-window counters |

## Authentication & sessions

1. `POST /api/auth/login` verifies the password with **bcrypt**.
2. On success it signs a **JWT (HS256)** with `JWT_SECRET` and sets it in an
   `httpOnly`, `SameSite=Lax` cookie (`Secure` in production).
3. `src/middleware.ts` protects page routes (redirects to `/login`); API routes
   each verify the session explicitly.
4. `JWT_SECRET` validation is centralized in `src/lib/config.ts` — production
   refuses to sign with a missing/weak/default secret.

## Email verification & password reset

- 6-digit OTPs are HMAC-hashed in `email_otps`, expire in 10 minutes, allow 5
  attempts, and are rate limited.
- Registration requires OTP verification before login.
- Password reset never reveals account details: `find-account` returns an opaque
  `lookupToken`, and the OTP is emailed server-side.

## Authorization

`requireMessMembership(messId, [roles])` (in `src/lib/auth.ts`) is the single
gate used by data APIs: it checks the caller is an **active member** of that mess
and, optionally, holds an allowed role. Admin mutations require `manager` or
`moderator` for that specific mess.

## Caching

Read-heavy queries are wrapped with Next's `unstable_cache` (`src/lib/cached-queries.ts`)
and invalidated by tag (`revalidateTag`) after mutations.

## Exports

`src/app/api/user/download-log` streams an `.xlsx` built by `src/lib/export-log.ts`
(ExcelJS). Spreadsheet formula injection is neutralised, and filenames are
sanitised.

## Security

See [SECURITY.md](../.github/SECURITY.md) for the threat model, controls and the
production checklist.
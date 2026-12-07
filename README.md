<p align="center">
  <img src="public/icon.png" alt="MMS Logo" width="100" />
</p>

<h1 align="center">Mess Meal Management System (MMS)</h1>

<p align="center">
  A full-stack web application for managing shared mess/house meal operations — tracking meals, expenses, deposits, menus, and member coordination.
</p>

<p align="center">
  <a href="https://github.com/tamalchakrovorty/MealManagementSystem/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/tamalchakrovorty/MealManagementSystem/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg" /></a>
  <img alt="Node 20.9+" src="https://img.shields.io/badge/node-%3E%3D20.9-brightgreen" />
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black" />
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" />
</p>

<p align="center">
  <a href="https://mms.kotitakarwebsite.com/">Live Demo</a> &nbsp;|&nbsp;
  <a href="./docs/USER_GUIDE.md">User Guide</a> &nbsp;|&nbsp;
  <a href="./docs/ARCHITECTURE.md">Architecture</a> &nbsp;|&nbsp;
  <a href="./docs/API.md">API</a> &nbsp;|&nbsp;
  <a href="./docs/DEPLOYMENT.md">Deployment</a>
</p>

<p align="center">
  <strong>Free &amp; open source under the MIT License</strong> — fork it, self-host it, and adapt it for your own mess.
</p>

---

## Features / বৈশিষ্ট্য

| Feature | Description |
|---------|-------------|
| **Create & Join Mess** | Create your own mess or join with an invite code or QR scan |
| **Meal Tracking** | Log breakfast, lunch, dinner meals with guest meal support |
| **Meal Off/On** | Set your meal status per slot (on/off/rice only/curry only) |
| **Guest Meals** | Request guest meals for one or multiple days with cost sharing |
| **Menu Planning** | Set daily menus with automatic food image matching |
| **Bazar Expenses** | Track shopping expenses and assign bazar duties |
| **Deposits** | Monitor member deposits, expenses, and balances |
| **Reports & Export** | Download monthly logs as styled Excel spreadsheets |
| **Notice Board** | Targeted announcements (all/group/individual) with pin support |
| **Freezer Stock** | Track freezer inventory with access control |
| **Multi-Mess** | Create, join, or switch between multiple messes |
| **Roles** | Manager, moderator, and member roles with permissions |
| **Login Options** | Login with email or phone number |
| **Dark Mode** | Full light/dark/system theme support |
| **Mobile Ready** | Optimized for mobile with bottom navigation |

## Screenshots

| Dashboard | Admin panel |
| :---: | :---: |
| ![Dashboard](docs/assets/screenshots/homepage.webp) | ![Admin dashboard](docs/assets/screenshots/admin-dashboard.webp) |
| ![User dashboard](docs/assets/screenshots/user-dashboard.webp) | ![Meal report](docs/assets/screenshots/report.webp) |
| ![Members](docs/assets/screenshots/admin-members.webp) | ![Menu](docs/assets/screenshots/admin-menu.webp) |
| ![Login](docs/assets/screenshots/login.webp) | ![Mobile](docs/assets/screenshots/mobile-home.webp) |

## Tech Stack / প্রযুক্তি

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn/ui |
| Database | PostgreSQL / CockroachDB |
| Auth | Custom JWT (jose + bcryptjs) |
| Export | ExcelJS |
| Icons | Lucide React |

## Quick Start / দ্রুত শুরু

### Prerequisites
- Node.js 20.9+
- PostgreSQL (or CockroachDB)

### 1. Clone & Install
```bash
git clone https://github.com/tamalchakrovorty/MealManagementSystem.git
cd MealManagementSystem
npm install
```

### 2. Set Up Database
```bash
sudo -u postgres psql -c "CREATE USER mmsuser WITH PASSWORD 'mmspass';"
sudo -u postgres psql -c "CREATE DATABASE mms OWNER mmsuser;"
PGPASSWORD=mmspass psql -U mmsuser -h localhost -d mms -f db/schema.sql
```

Migrations (email verification, security tables, …) are applied after the
environment is configured — see step 3. To load a fictional demo account
(`demo@example.com` / `Demo1234`) as well, run `psql … -f db/seed.sql`.

### 3. Configure Environment
```bash
cp .env.example .env.local
```
Edit `.env.local` (generate a strong secret with `openssl rand -hex 32`):
```
DATABASE_URL=postgresql://mmsuser:mmspass@localhost:5432/mms
JWT_SECRET=<paste-output-of-openssl-rand-hex-32>
APP_URL=http://localhost:3000

# Gmail SMTP (OTP emails for email verification + password reset)
# Google Account → Security → 2-Step Verification → App passwords
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourgmail@gmail.com
SMTP_PASS=your-16-character-app-password
```

Apply database migrations:
```bash
npm run db:migrate
```

Without `SMTP_*`, OTP codes are printed to the dev server console instead of being
emailed, so local development still works.

### 4. Run
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000)

### Run with Docker (optional)

If you have Docker, you can bring up the app + PostgreSQL in one command:

```bash
JWT_SECRET="$(openssl rand -hex 32)" docker compose -f docker/docker-compose.yml up --build
```
Then open [http://localhost:3000](http://localhost:3000). The database schema is
applied automatically on first start. Set `JWT_SECRET` to a strong value before
exposing it publicly.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL/CockroachDB connection string |
| `JWT_SECRET` | Yes | Secret used to sign session/OTP tokens. **Must be ≥32 random chars.** Generate with `openssl rand -hex 32`. |
| `APP_URL` | Recommended | Public base URL (e.g. `https://mms.example.com`). Used for OAuth redirects; prevents host-header abuse. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | Google OAuth login. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | No | Same client ID, exposed to the browser. |
| `SMTP_HOST` | No* | SMTP host (defaults to `smtp.gmail.com`) |
| `SMTP_PORT` | No* | SMTP port (defaults to `587`, STARTTLS) |
| `SMTP_USER` | No* | Gmail address used to send |
| `SMTP_PASS` | No* | Gmail **App Password** (16 chars; spaces are ignored) |
| `SMTP_FROM` | No | From header, defaults to `SMTP_USER` |
| `SSL_CERT_PATH` | No | Path to a CA certificate for managed DB TLS (e.g. CockroachDB). |
| `DB_SSL_INSECURE` | No | Set to `1` to disable DB certificate verification (not recommended). |

\* Required in production to email OTP codes; in development the code is logged to the console.

## Security

This project ships with the following protections:

- **Passwords**: bcrypt hashing; server-enforced minimum length + letter/number policy.
- **Sessions**: signed JWT (HS256) in an `httpOnly`, `SameSite=Lax`, `Secure`-in-production cookie. The app refuses to start signing with the default dev secret in production.
- **Rate limiting**: DB-backed throttling on login, registration, OTP send/verify, password reset and mess joins.
- **No account enumeration**: the “forgot password” flow returns a generic response and never reveals account details.
- **Authorization**: every admin API route checks the caller's role in *that* mess (manager/moderator/member).
- **Uploads**: images are validated by magic bytes and size.
- **Exports**: spreadsheet formula-injection is neutralised.
- **Headers**: CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS.
- **OAuth**: Google login uses a signed `state` cookie to prevent login-CSRF.

### Production checklist

1. Generate a unique `JWT_SECRET` (`openssl rand -hex 32`) — never reuse the dev value.
2. Set `APP_URL` to your real HTTPS origin.
3. Put the app behind HTTPS (the session cookie is `Secure` when `NODE_ENV=production`).
4. Run `npm run db:migrate` so the `rate_limits` table exists.
5. Configure `SMTP_*` so verification/reset emails are delivered.
6. If using CockroachDB Cloud, set `SSL_CERT_PATH` to the cluster CA (do **not** set `DB_SSL_INSECURE`).
7. Keep dependencies updated and run `npm audit` periodically.

## User Guide / ব্যবহার নির্দেশিকা

**For end users and admins:** See the full [User Guide (English + Bangla)](docs/USER_GUIDE.md) for step-by-step instructions on every feature.

## Project Structure
```
.
├── src/
│   ├── app/
│   │   ├── (auth)/              # Login, register, forgot password
│   │   ├── (dashboard)/         # Dashboard pages (admin + user)
│   │   └── api/                 # REST API (~40 endpoints)
│   ├── components/              # shared + shadcn/ui components
│   ├── lib/                     # auth, db, validation, rate-limit, otp, mail, export
│   └── __tests__/               # Jest tests
├── db/                          # SQL schema, seed data, migrations
├── scripts/                     # setup.sh and migrate.sh
├── docs/                        # API, user guide, architecture, deployment
├── public/                      # static assets
├── docker/                      # Dockerfile + docker-compose.yml
├── .github/                     # CI, Dependabot, community docs, templates
└── ...config files (Next.js, TS, ESLint, Jest)
```

## Contributing
See [.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md). Contributions are released under the
same MIT License.

## Changelog
See [docs/CHANGELOG.md](./docs/CHANGELOG.md).

## License
This project is **free and open-source software** licensed under the
[MIT License](./LICENSE). You may use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies — as long as you keep the copyright notice. You
can fork it and run it for your own mess, school, hostel, or community.

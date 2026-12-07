# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-07

First public, self-hostable release.

### Added

- Mess creation/joining, meal tracking, guest meals, meal off/on.
- Menu planning, bazar expenses and duties, deposits, freezer stock.
- Requests workflow (join, leave, meal off/on, guest meals, stock access).
- Notices, notifications, contacts and events.
- Role-based access (manager / moderator / member).
- Email verification and password reset via OTP.
- Google OAuth login.
- Monthly Excel export.
- Dark/light/system theme and mobile-friendly UI.
- Dockerfile and `docker-compose.yml` for one-command self-hosting.
- `scripts/setup.sh` and `scripts/migrate.sh` helpers.

### Security

- Fixed an authorization bypass in the join-approval endpoint.
- Added DB-backed rate limiting to auth, OTP and join endpoints.
- Removed PII/account enumeration from the password-reset flow.
- Added OAuth `state` validation, password policy, upload sniffing and export
  hardening.
- Added security headers (CSP, HSTS, frame/content-type/referrer policies).
- Production refuses to sign sessions with a missing/weak/default JWT secret.
- Database TLS verification is enabled by default for managed databases.

### Changed

- Repository reorganized (`db/`, `scripts/`, `docs/`).
- Removed the committed sample database dump (contained real accounts); replaced
  with `db/schema.sql` + fictional `db/seed.sql`.
- Node.js 20.9+ is now required (Next.js 16).
- Added Prettier, EditorConfig, Dependabot and stricter CI.

### License

Released under the [MIT License](../LICENSE).
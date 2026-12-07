#!/usr/bin/env bash
# Apply all SQL migrations in order.
#
# Usage (from the repo root):
#   ./src/db/migrate.sh                     # reads DATABASE_URL from env or .env.local
#   DATABASE_URL=postgres://... ./src/db/migrate.sh
#
# Safe to run repeatedly: every migration is written to be idempotent.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATIONS_DIR="$ROOT_DIR/src/db/migrations"

if [ -z "${DATABASE_URL:-}" ] && [ -f "$ROOT_DIR/.env.local" ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT_DIR/.env.local" | head -n1 | cut -d= -f2- || true)"
  export DATABASE_URL
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set and was not found in .env.local" >&2
  exit 1
fi

if [ ! -d "$MIGRATIONS_DIR" ]; then
  echo "ERROR: migrations directory not found: $MIGRATIONS_DIR" >&2
  exit 1
fi

shopt -s nullglob
files=("$MIGRATIONS_DIR"/*.sql)
if [ ${#files[@]} -eq 0 ]; then
  echo "No migrations found in $MIGRATIONS_DIR"
  exit 0
fi

for file in "${files[@]}"; do
  echo "Applying $(basename "$file")..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$file"
  echo "  OK"
done

echo "All migrations applied."
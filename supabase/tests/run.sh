#!/usr/bin/env bash
# Runs RLS tests against a throwaway local Postgres 16 (no Docker needed).
# Supabase's auth/storage schemas are stubbed in stubs.sql (test-only).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PGBIN=/usr/lib/postgresql/16/bin
DIR="$(mktemp -d)"
chown postgres "$DIR"
trap 'su postgres -c "$PGBIN/pg_ctl -D $DIR/data stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
su postgres -c "$PGBIN/initdb -D $DIR/data -A trust >/dev/null"
su postgres -c "$PGBIN/pg_ctl -D $DIR/data -o \"-p 54399 -k $DIR\" -l $DIR/log -w start >/dev/null"
P="psql -h $DIR -p 54399 -U postgres -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "create database t" 
for f in "$HERE/stubs.sql" "$HERE/../migrations/"*.sql "$HERE/rls.test.sql"; do
  echo "== $(basename "$f")"
  $P -d t -f "$f"
done
echo "RLS TESTS PASSED"

#!/usr/bin/env bash
# Jalankan: DATABASE_URL=postgres://... bash supabase/tests/run.sh   (database kosong!)
set -euo pipefail
cd "$(dirname "$0")/.."
for f in tests/00_stub_supabase.sql migrations/*.sql tests/10_rules_test.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

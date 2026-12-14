#!/usr/bin/env bash
# Usage: PGHOST=/tmp/pg PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists nm_test" -c "create database nm_test"
for f in tests/supabase_stubs.sql migrations/*.sql; do $P -d nm_test -f "$f"; done
out=$(for t in tests/engine_test.sql tests/protection_test.sql tests/sharing_test.sql tests/admin_test.sql tests/access_test.sql tests/diagnostics_test.sql tests/free_mocks_test.sql tests/paywall_test.sql tests/pricing_test.sql; do $P -d nm_test -t -A -F' | ' -f "$t" 2>&1; done | grep -v '^$')
echo "$out"
if echo "$out" | grep -qE '\| f$|ERROR'; then echo "FAILED"; exit 1; fi
echo "ALL CHECKS PASSED ($(echo "$out" | wc -l) checks)"

#!/usr/bin/env bash
# Builds the app, starts the production build against a scratch database, and runs
# the API tests and the phone-size browser tests against it.
#
#   TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/permit_test bash script/run-tests.sh
#
# WARNING: the database named by TEST_DATABASE_URL is wiped. Never point it at real data.
set -euo pipefail

: "${TEST_DATABASE_URL:?Set TEST_DATABASE_URL to a scratch Postgres database (it will be wiped)}"
PORT="${TEST_PORT:-5099}"
WORK="$(mktemp -d)"
export DATABASE_URL="$TEST_DATABASE_URL"
export TEST_BASE_URL="http://localhost:${PORT}"
export OWNER_EMAIL="owner.$(date +%s)@example.com"
export OWNER_PASSWORD="$(node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))")"
export EMAIL_OUTBOX_FILE="${WORK}/outbox.jsonl"
# Use a system Chromium when one is provided (set CHROMIUM_PATH yourself to override).
if [ -z "${CHROMIUM_PATH:-}" ] && [ -x /opt/pw-browsers/chromium ]; then export CHROMIUM_PATH=/opt/pw-browsers/chromium; fi
: > "$EMAIL_OUTBOX_FILE"

echo "== reset scratch database"
psql "$DATABASE_URL" -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" >/dev/null 2>&1
npx drizzle-kit push --force >/dev/null

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  echo "== build"
  npm run build >/dev/null
fi

echo "== start production build on :${PORT}"
NODE_ENV=production PORT="$PORT" \
  SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" \
  ALLOW_INSECURE_COOKIES=1 APP_BASE_URL="$TEST_BASE_URL" \
  AUTH_REGISTER_MAX_PER_HOUR=5000 AUTH_RESET_MAX_PER_HOUR=500 API_RATE_LIMIT_PER_15_MIN=100000 \
  node dist/index.cjs > "${WORK}/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  if curl -sf "${TEST_BASE_URL}/api/config" >/dev/null; then break; fi
  sleep 1
done
curl -sf "${TEST_BASE_URL}/api/config" >/dev/null || { echo "server did not start"; tail -40 "${WORK}/server.log"; exit 1; }

STATUS=0
echo "== API tests"
npx tsx --test --test-reporter=spec tests/api/*.test.ts || STATUS=1

if [ "${SKIP_STARTUP:-0}" != "1" ]; then
  # Upgrade and host-setting tests start their own servers against a second scratch
  # database. By default it is TEST_DATABASE_URL with "_startup" added to the name.
  export STARTUP_DATABASE_URL="${STARTUP_DATABASE_URL:-${TEST_DATABASE_URL%%\?*}_startup}"
  export STARTUP_TEST_PORT="${STARTUP_TEST_PORT:-$((PORT + 20))}"
  echo "== upgrade and host-setting tests (${STARTUP_DATABASE_URL##*/})"
  psql "$DATABASE_URL" -q -c "DROP DATABASE IF EXISTS \"${STARTUP_DATABASE_URL##*/}\"" -c "CREATE DATABASE \"${STARTUP_DATABASE_URL##*/}\"" >/dev/null 2>&1 || true
  npx tsx --test --test-reporter=spec tests/startup/*.test.ts || STATUS=1
fi

if [ "${SKIP_E2E:-0}" != "1" ]; then
  echo "== browser tests (phone viewport)"
  node tests/e2e/run.mjs || STATUS=1
fi

echo "server log: ${WORK}/server.log"
exit $STATUS

#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

BACKEND_DIR="${BACKEND_DIR:-$ROOT/../backend}"
PORT="${PORT:-4000}"
ADMIN_PORT="${ADMIN_PORT:-3355}"
PROOF_ID="${PROOF_ID:-local-$(date +%Y%m%d%H%M%S)}"
PROOF_ID="$(printf '%s' "$PROOF_ID" | tr -c 'A-Za-z0-9-' '-' | cut -c1-48)"

export BACKEND_DIR PORT ADMIN_PORT PROOF_ID
export PROOF_API_URL="${PROOF_API_URL:-http://127.0.0.1:${PORT}/api/v1}"
export REAL_BACKEND_FIXTURES="${REAL_BACKEND_FIXTURES:-$ROOT/tests/real/.fixtures.json}"
export ADMIN_SESSION_SECRET="${ADMIN_SESSION_SECRET:-proof-admin-session-secret-0123456789abcdef}"

# The proof must never inherit production mail or auth settings. These values
# are disposable test credentials, not deployment secrets.
export NODE_ENV=test
export JWT_SECRET='proof-jwt-secret-0123456789abcdef0123456789abcdef'
export MODERATOR_JWT_SECRET='proof-moderator-jwt-secret-0123456789abcdef'
export MODERATOR_MFA_KEY='proof-moderator-mfa-key-0123456789abcdef'
export EMAIL_PREFERENCES_SECRET='proof-email-preferences-secret-0123456789'
export APPEAL_SECRET='proof-appeal-secret-0123456789abcdef'
export CORS_ORIGIN="http://127.0.0.1:${ADMIN_PORT},http://localhost:${ADMIN_PORT}"
export MODERATION_IP_ALLOWLIST='127.0.0.1,::1'
export MAIL_TRANSPORT='log'
export EMAIL_WORKER='off'
export PUBLIC_WEB_URL="http://127.0.0.1:${ADMIN_PORT}"
export PUBLIC_API_URL="http://127.0.0.1:${PORT}/api/v1"

node tests/real/guard-db.mjs
(cd "$BACKEND_DIR" && npm run build)

BACKEND_LOG="$(mktemp)"
(cd "$BACKEND_DIR" && node dist/server.js) >"$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!

cleanup() {
  local status=$?
  set +e
  trap - EXIT
  if [[ -n "${BACKEND_PID:-}" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null
    wait "$BACKEND_PID" 2>/dev/null
  fi
  node tests/real/cleanup.mjs
  local cleanup_status=$?
  rm -f "$REAL_BACKEND_FIXTURES"
  if [[ "$status" -eq 0 && "$cleanup_status" -ne 0 ]]; then
    status=$cleanup_status
  fi
  if [[ "$status" -ne 0 ]]; then
    echo '--- backend log (last 100 lines) ---'
    tail -n 100 "$BACKEND_LOG" || true
  fi
  rm -f "$BACKEND_LOG"
  exit "$status"
}
trap cleanup EXIT

node tests/real/wait-for-backend.mjs
node tests/real/setup.mjs
npx playwright test -c playwright.real.config.ts

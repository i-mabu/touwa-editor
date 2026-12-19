#!/usr/bin/env bash
# ------------------------------------------------------------
# 🔨 Touwa Editor one-command build.
#
# Installs dependencies, then runs the type check, the test suite, the
# full verification set and the production build, in the same order as
# CI (.github/workflows/ci.yml). The first failing step stops the
# script and names the step that failed.
# ------------------------------------------------------------

set -euo pipefail
cd "$(dirname "$0")"

step() {
  echo
  echo "===== $1 ====="
}

fail() {
  echo "ERROR: step failed: $1" >&2
  exit 1
}

command -v node >/dev/null 2>&1 || fail "prerequisite check (node not found)"
command -v npm >/dev/null 2>&1 || fail "prerequisite check (npm not found)"

step "1/5 Install dependencies"
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund || fail "install dependencies (npm ci)"
else
  npm install --no-audit --no-fund || fail "install dependencies (npm install)"
fi

step "2/5 Type check (npm run typecheck)"
npm run typecheck || fail "type check (npm run typecheck)"

step "3/5 Tests (npm test)"
npm test || fail "tests (npm test)"

step "4/5 Verification (npm run verify:all)"
npm run verify:all || fail "verification (npm run verify:all)"

step "5/5 Build (npm run build)"
npm run build || fail "build (npm run build)"

echo
echo "BUILD OK: touwa-editor build and tests succeeded (output: out/)"

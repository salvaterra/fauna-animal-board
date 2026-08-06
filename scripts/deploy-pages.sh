#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:=b52d1b23b7ffd4142a67ded034ff34a0}"
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID

npm run build
npx wrangler pages deploy dist \
  --project-name=fauna-animal-board \
  --branch=main \
  --commit-dirty=true

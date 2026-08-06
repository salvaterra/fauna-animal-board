#!/usr/bin/env bash
# Updates a Duck DNS subdomain. Domain must already exist in the Duck DNS dashboard.
# Usage: DUCKDNS_TOKEN=... DUCKDNS_DOMAIN=faunaboard ./scripts/update-duckdns.sh [ip]
set -euo pipefail
: "${DUCKDNS_TOKEN:?Set DUCKDNS_TOKEN (from https://www.duckdns.org)}"
: "${DUCKDNS_DOMAIN:?Set DUCKDNS_DOMAIN (subdomain only, e.g. faunaboard)}"
IP="${1:-}"
URL="https://www.duckdns.org/update?domains=${DUCKDNS_DOMAIN}&token=${DUCKDNS_TOKEN}&verbose=true"
if [[ -n "$IP" ]]; then
  URL+="&ip=${IP}"
fi
RESP="$(curl -sS "$URL")"
echo "$RESP"
[[ "$RESP" == OK* ]] || { echo "Duck DNS update failed (got: $RESP). Check token and that the domain exists in your Duck DNS account." >&2; exit 1; }

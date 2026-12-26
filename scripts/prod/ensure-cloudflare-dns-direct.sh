#!/usr/bin/env bash
# Cloudflare DNS-only (graue Wolke): A/AAAA direkt auf den Origin-Server.
# Verhindert Timeouts über Cloudflare-Edge-IPs in einigen Regionen.
#
# Token einmalig auf dem Server:
#   /etc/easyerp/cloudflare.env
#     CLOUDFLARE_API_TOKEN=...
#     CLOUDFLARE_ZONE_ID=...        # optional — wird sonst per API ermittelt
#     ORIGIN_IP=203.0.113.10        # optional (Beispiel-IP)
#     ORIGIN_IPV6=2a02:4780:...     # optional
#
# Nutzung:
#   bash scripts/prod/ensure-cloudflare-dns-direct.sh
#   DOMAIN=erp.example.com CLOUDFLARE_API_TOKEN=... bash scripts/prod/ensure-cloudflare-dns-direct.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/public-health.sh
source "${SCRIPT_DIR}/lib/public-health.sh"

DOMAIN="${DOMAIN:?DOMAIN setzen, z. B. DOMAIN=erp.example.com}"
ENV_FILE="${CLOUDFLARE_ENV_FILE:-/etc/easyerp/cloudflare.env}"
ORIGIN_IP="${ORIGIN_IP:-$(public_health_origin_ip)}"
ORIGIN_IPV6="${ORIGIN_IPV6:-}"
API_BASE="https://api.cloudflare.com/client/v4"

log() { echo "[easyerp-cf-dns] $*"; }
ok()  { echo "[easyerp-cf-dns] ✔ $*"; }
die() { echo "[easyerp-cf-dns] FEHLER: $*" >&2; exit 1; }

if [[ -f "$ENV_FILE" ]]; then
  # shellcheck disable=SC1090
  set -a
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  log "CLOUDFLARE_API_TOKEN fehlt (${ENV_FILE}) — DNS-only übersprungen."
  exit 0
fi

cf_api() {
  local method="$1"
  local path="$2"
  local data="${3:-}"
  local tmp
  tmp="$(mktemp)"
  if [[ -n "$data" ]]; then
    curl -fsS --max-time 30 -X "$method" \
      -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
      -H "Content-Type: application/json" \
      --data "$data" \
      "${API_BASE}${path}" >"$tmp"
  else
    curl -fsS --max-time 30 -X "$method" \
      -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
      -H "Content-Type: application/json" \
      "${API_BASE}${path}" >"$tmp"
  fi
  python3 - "$tmp" <<'PY'
import json, sys
path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    body = json.load(f)
if not body.get("success"):
    errs = body.get("errors") or body
    raise SystemExit(f"Cloudflare API Fehler: {errs}")
print(json.dumps(body.get("result"), ensure_ascii=False))
PY
  rm -f "$tmp"
}

resolve_zone_id() {
  if [[ -n "${CLOUDFLARE_ZONE_ID:-}" ]]; then
    echo "$CLOUDFLARE_ZONE_ID"
    return 0
  fi
  cf_api GET "/zones?name=${DOMAIN}" | python3 -c 'import json,sys; r=json.load(sys.stdin); print(r[0]["id"] if r else "")'
}

upsert_record() {
  local zone_id="$1"
  local record_type="$2"
  local name="$3"
  local content="$4"
  local proxied="${5:-false}"

  local existing_id
  existing_id="$(cf_api GET "/zones/${zone_id}/dns_records?type=${record_type}&name=${name}" | python3 -c 'import json,sys; r=json.load(sys.stdin); print(r[0]["id"] if r else "")')"

  local payload
  payload="$(python3 - "$record_type" "$name" "$content" "$proxied" <<'PY'
import json, sys
record_type, name, content, proxied = sys.argv[1:5]
print(json.dumps({
    "type": record_type,
    "name": name,
    "content": content,
    "proxied": proxied.lower() == "true",
    "ttl": 1,
}))
PY
)"

  if [[ -n "$existing_id" ]]; then
    cf_api PATCH "/zones/${zone_id}/dns_records/${existing_id}" "$payload" >/dev/null
    ok "Aktualisiert ${record_type} ${name} → ${content} (proxied=${proxied})"
  else
    cf_api POST "/zones/${zone_id}/dns_records" "$payload" >/dev/null
    ok "Angelegt ${record_type} ${name} → ${content} (proxied=${proxied})"
  fi
}

main() {
  [[ -n "$ORIGIN_IP" ]] || die "Origin-IP konnte nicht ermittelt werden."
  log "Domain=${DOMAIN} Origin=${ORIGIN_IP}"
  local zone_id
  zone_id="$(resolve_zone_id)"
  [[ -n "$zone_id" ]] || die "Zone für ${DOMAIN} nicht gefunden."

  upsert_record "$zone_id" "A" "$DOMAIN" "$ORIGIN_IP" "false"
  upsert_record "$zone_id" "A" "www.${DOMAIN}" "$ORIGIN_IP" "false"

  if [[ -z "$ORIGIN_IPV6" ]]; then
    ORIGIN_IPV6="$(ip -6 route get 2606:4700::1 2>/dev/null | awk '/src/ {print $7; exit}' || true)"
  fi
  if [[ -n "$ORIGIN_IPV6" ]]; then
    upsert_record "$zone_id" "AAAA" "$DOMAIN" "$ORIGIN_IPV6" "false"
    upsert_record "$zone_id" "AAAA" "www.${DOMAIN}" "$ORIGIN_IPV6" "false"
  else
    log "Kein Origin-IPv6 — AAAA übersprungen."
  fi

  sleep 2
  if public_health_warn_dns_proxy "$DOMAIN" "$ORIGIN_IP"; then
    ok "Öffentliche DNS zeigt nicht mehr auf Cloudflare-Proxy."
  else
    log "DNS-Propagation kann einige Minuten dauern."
  fi
}

main "$@"

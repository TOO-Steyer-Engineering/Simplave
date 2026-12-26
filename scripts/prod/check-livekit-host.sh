#!/usr/bin/env bash
# Read-only Preflight für das einmalige LiveKit-Host-Wiring.
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
SIMPLAVE_PROD_LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib"
# shellcheck source=scripts/prod/lib/domain.sh
source "${SIMPLAVE_PROD_LIB}/domain.sh"
DOMAIN="$(resolve_domain || true)"
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"
ENV_RUNNER="${LIVEKIT_ENV_RUNNER:-$SCRIPT_DIR/lib/run-with-systemd-env.py}"
EXPECTED_WS_URL="wss://rtc.${DOMAIN}"
EXPECTED_HEALTH_URL="http://127.0.0.1:7880/"

log() { echo "[livekit-host-preflight] $*"; }
fail_bootstrap() {
  echo "[livekit-host-preflight] FEHLER: $*" >&2
  echo "[livekit-host-preflight] HINWEIS: Host-Bootstrap fehlt oder ist veraltet. scripts/prod/install-prod.sh ausführen." >&2
  exit 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 \
    || fail_bootstrap "Befehl fehlt: $1"
}

env_get() {
  python3 "$ENV_RUNNER" --get "$ENV_FILE" "$1"
}

check_env_contract() {
  [[ -r "$ENV_FILE" ]] || fail_bootstrap "Env-Datei ist nicht lesbar: $ENV_FILE"
  [[ -f "$ENV_RUNNER" ]] || fail_bootstrap "Gemeinsamer Env-Parser fehlt."

  local key value
  for key in \
    LIVEKIT_API_KEY \
    LIVEKIT_API_SECRET \
    LIVEKIT_WS_URL \
    LIVEKIT_HEALTH_URL
  do
    if ! value="$(env_get "$key" 2>/dev/null)" || [[ -z "$value" ]]; then
      fail_bootstrap "Env-Vertrag ungültig oder erforderlicher Key fehlt: $key"
    fi
  done

  local ws_url
  ws_url="$(env_get LIVEKIT_WS_URL)"
  case "$ws_url" in
    "$EXPECTED_WS_URL"|"${EXPECTED_WS_URL}:443") ;;
    *) fail_bootstrap "LIVEKIT_WS_URL entspricht nicht dem festen Produktionsvertrag." ;;
  esac
  [[ "$(env_get LIVEKIT_HEALTH_URL)" == "$EXPECTED_HEALTH_URL" ]] \
    || fail_bootstrap "LIVEKIT_HEALTH_URL entspricht nicht dem festen Loopback-Vertrag."
  log "Env-Vertrag vollständig."
}

check_caddy_contract() {
  [[ -r "$CADDYFILE" ]] || fail_bootstrap "Caddyfile ist nicht lesbar: $CADDYFILE"
  if ! caddy validate --config "$CADDYFILE" --adapter caddyfile >/dev/null 2>&1; then
    fail_bootstrap "caddy validate ist fehlgeschlagen."
  fi

  if ! python3 - "$CADDYFILE" "$DOMAIN" <<'PY'
import re
import sys

path, domain = sys.argv[1], sys.argv[2]
try:
    source = open(path, encoding="utf-8").read()
except (OSError, UnicodeError):
    raise SystemExit(1)

source = re.sub(r"(?m)#.*$", "", source)

def block_for(label: str) -> str | None:
    match = re.search(
        rf"(?m)^[ \t]*{re.escape(label)}[ \t]*\{{",
        source,
    )
    if not match:
        return None
    depth = 0
    for index in range(match.end() - 1, len(source)):
        if source[index] == "{":
            depth += 1
        elif source[index] == "}":
            depth -= 1
            if depth == 0:
                return source[match.end():index]
    return None

rtc = block_for(f"rtc.{domain}")
app = block_for(domain)
if rtc is None or not re.search(
    r"(?m)^[ \t]*reverse_proxy[ \t]+127\.0\.0\.1:7880(?:[ \t]|$)",
    rtc,
):
    raise SystemExit(1)
if app is None:
    raise SystemExit(1)
body_limit = re.search(
    r"request_body[ \t]+/api/livekit/webhook[ \t]*\{(?P<body>.*?)\}",
    app,
    re.S,
)
if not body_limit or not re.search(
    r"(?m)^[ \t]*max_size[ \t]+256KB[ \t]*$",
    body_limit.group("body"),
):
    raise SystemExit(1)
PY
  then
    fail_bootstrap "Caddy-vHost rtc.${DOMAIN} oder Webhook-Body-Limit fehlt."
  fi
  log "Caddy-vHost, Reverse-Proxy und Webhook-Body-Limit gültig."
}

ufw_anywhere_rule_present() {
  local status="$1"
  local rule="$2"
  awk -v expected="$rule" '
    $1 == expected && $2 == "ALLOW" && $3 == "Anywhere" { found = 1 }
    END { exit(found ? 0 : 1) }
  ' <<<"$status"
}

ufw_rule_present() {
  local status="$1"
  local rule="$2"
  awk -v expected="$rule" '
    $1 == expected && $2 == "ALLOW" { found = 1 }
    END { exit(found ? 0 : 1) }
  ' <<<"$status"
}

check_ufw_contract() {
  local status
  status="$(ufw status 2>/dev/null)" \
    || fail_bootstrap "UFW-Status ist nicht lesbar."
  grep -qi '^Status:[[:space:]]*active' <<<"$status" \
    || fail_bootstrap "UFW ist nicht aktiv."

  local rule
  for rule in "7881/tcp" "3478/udp" "50000:50050/udp"; do
    ufw_anywhere_rule_present "$status" "$rule" \
      || fail_bootstrap "UFW-Anywhere-Regel fehlt: $rule"
  done
  if ufw_rule_present "$status" "7880" \
    || ufw_rule_present "$status" "7880/tcp"; then
    fail_bootstrap "UFW darf Signaling-Port 7880 nicht öffentlich öffnen."
  fi
  log "UFW-Anywhere-Regeln vollständig; 7880 bleibt geschlossen."
}

main() {
  require_cmd python3
  require_cmd caddy
  require_cmd ufw
  require_cmd awk
  require_cmd grep

  check_env_contract
  check_caddy_contract
  check_ufw_contract
  log "Read-only Host-Preflight erfolgreich."
}

main "$@"

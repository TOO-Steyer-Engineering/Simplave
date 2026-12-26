#!/usr/bin/env bash
# Read-only Produktions-Smoke für die self-hosted LiveKit-Installation.
# Exit 0: alle Prüfungen erfolgreich; 1: Smoke-Fehler; 2: Ausführungsumgebung fehlt.
set -uo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/prod/lib/public-health.sh
source "$SCRIPT_DIR/lib/public-health.sh"
set +e

ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
# shellcheck source=scripts/prod/lib/domain.sh
source "$SCRIPT_DIR/lib/domain.sh"
DOMAIN="$(resolve_domain || true)"
ENV_RUNNER="${LIVEKIT_ENV_RUNNER:-$SCRIPT_DIR/lib/run-with-systemd-env.py}"
CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-/etc/easyerp/livekit-runtime.yaml}"
CONTAINER="${LIVEKIT_CONTAINER:-easyerp-livekit}"
LOOPBACK_URL="http://127.0.0.1:7880/"
EXPECTED_WS_URL="wss://rtc.${DOMAIN}"
EXPECTED_HEALTH_URL="http://127.0.0.1:7880/"
WEBHOOK_URL="https://${DOMAIN}/api/livekit/webhook"
ORIGIN_IPV6="${ORIGIN_IPV6:-}"
FAILURES=0

log_ok() { printf '[smoke-livekit] OK: %s\n' "$*"; }
log_fail() {
  printf '[smoke-livekit] FEHLER: %s\n' "$*" >&2
  FAILURES=$((FAILURES + 1))
}
die_usage() {
  printf '[smoke-livekit] FEHLER: %s\n' "$*" >&2
  exit 2
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die_usage "Befehl fehlt: $1"
}

env_get() {
  python3 "$ENV_RUNNER" --get "$ENV_FILE" "$1"
}

env_key_present() {
  local value
  value="$(env_get "$1" 2>/dev/null)" && [[ -n "$value" ]]
}

rtc_host_from_env() {
  local ws_url
  ws_url="$(env_get LIVEKIT_WS_URL 2>/dev/null)" || return 1
  case "$ws_url" in
    "$EXPECTED_WS_URL"|"${EXPECTED_WS_URL}:443") ;;
    *) return 1 ;;
  esac
  printf '%s' "rtc.${DOMAIN}"
}

accepted_livekit_http_code() {
  local code="$1"
  [[ "$code" != "000" ]] || return 1
  [[ "$code" =~ ^2 ]] && return 0
  case "$code" in
    401|404) return 0 ;;
  esac
  return 1
}

livekit_config_contract() {
  local expected_api_key="$1"
  python3 - "$CONFIG_PATH" "$expected_api_key" "$WEBHOOK_URL" <<'PY'
import re
import sys

try:
    lines = open(sys.argv[1], encoding="utf-8").readlines()
except OSError:
    raise SystemExit(1)

sections: dict[str, dict[str, str]] = {}
webhook_urls: list[str] = []
current: str | None = None
in_webhook_urls = False
for raw in lines:
    line = raw.split("#", 1)[0].rstrip()
    if not line.strip():
        continue
    top = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_-]*):\s*", line)
    if top:
        current = top.group(1)
        in_webhook_urls = False
        sections.setdefault(current, {})
        continue
    list_item = re.fullmatch(r"\s+-\s*(.*?)\s*", line)
    if current == "webhook" and in_webhook_urls and list_item:
        webhook_urls.append(list_item.group(1).strip().strip("\"'"))
        continue
    nested = re.fullmatch(
        r"\s+([A-Za-z_][A-Za-z0-9_-]*):\s*(.*?)\s*",
        line,
    )
    if current and nested:
        value = nested.group(2).strip().strip("\"'")
        sections[current][nested.group(1)] = value
        in_webhook_urls = current == "webhook" and nested.group(1) == "urls"
        continue
    if not raw[:1].isspace():
        current = None
        in_webhook_urls = False

rtc = sections.get("rtc", {})
turn = sections.get("turn", {})
webhook = sections.get("webhook", {})
expected_rtc = {
    "tcp_port": "7881",
    "port_range_start": "50000",
    "port_range_end": "50050",
    "use_external_ip": "true",
}
expected_turn = {
    "enabled": "true",
    "udp_port": "3478",
}
if any(rtc.get(key, "").lower() != value for key, value in expected_rtc.items()):
    raise SystemExit(1)
if any(turn.get(key, "").lower() != value for key, value in expected_turn.items()):
    raise SystemExit(1)
if webhook.get("api_key") != sys.argv[2]:
    raise SystemExit(1)
if webhook_urls != [sys.argv[3]]:
    raise SystemExit(1)
domain = turn.get("domain", "").strip()
if not domain:
    raise SystemExit(1)
print(domain, end="")
PY
}

signaling_auth_challenge_ok() {
  public_health_livekit_auth_challenge "$@"
}

docker_bindings_valid() {
  docker inspect "$CONTAINER" | python3 -c '
import json
import sys

info = json.load(sys.stdin)[0]
bindings = info.get("HostConfig", {}).get("PortBindings") or {}

def published(container_port, host_port, host_ip=None, public=False):
    entries = bindings.get(container_port) or []
    return any(
        entry.get("HostPort") == host_port
        and (host_ip is None or entry.get("HostIp") == host_ip)
        and (
            not public
            or entry.get("HostIp") in ("", "0.0.0.0", "::")
        )
        for entry in entries
    )

if not published("7880/tcp", "7880", "127.0.0.1"):
    raise SystemExit(1)
if not published("7881/tcp", "7881", public=True):
    raise SystemExit(1)
if not published("3478/udp", "3478", public=True):
    raise SystemExit(1)
for port in range(50000, 50051):
    value = str(port)
    if not published(f"{value}/udp", value, public=True):
        raise SystemExit(1)

mount = next(
    (item for item in info.get("Mounts", []) if item.get("Destination") == "/etc/livekit.yaml"),
    None,
)
if not mount or mount.get("RW", True):
    raise SystemExit(1)
'
}

firewall_anywhere_rule_present() {
  local status="$1"
  local rule="$2"
  awk -v expected="$rule" '
    $1 == expected && $2 == "ALLOW" && $3 == "Anywhere" { found = 1 }
    END { exit(found ? 0 : 1) }
  ' <<<"$status"
}

firewall_rule_present() {
  local status="$1"
  local rule="$2"
  awk -v expected="$rule" '
    $1 == expected && $2 == "ALLOW" { found = 1 }
    END { exit(found ? 0 : 1) }
  ' <<<"$status"
}

for command in docker python3 curl dig sort ss ufw grep awk tr; do
  require_cmd "$command"
done

[[ -r "$ENV_FILE" ]] || die_usage "Env-Datei ist nicht lesbar."
[[ -f "$ENV_RUNNER" ]] || die_usage "Gemeinsamer Env-Parser fehlt."

for key in \
  LIVEKIT_API_KEY \
  LIVEKIT_API_SECRET \
  LIVEKIT_WS_URL \
  LIVEKIT_HEALTH_URL
do
  if env_key_present "$key"; then
    log_ok "Env-Key ${key} ist vorhanden."
  else
    log_fail "Env-Vertrag ungültig: ${key} fehlt, ist leer oder die Datei enthält doppelte aktive Keys."
  fi
done

if [[ "$(env_get LIVEKIT_HEALTH_URL 2>/dev/null)" == "$EXPECTED_HEALTH_URL" ]]; then
  log_ok "LIVEKIT_HEALTH_URL entspricht dem festen Loopback-Vertrag."
else
  log_fail "LIVEKIT_HEALTH_URL weicht vom festen Loopback-Vertrag ab."
fi

origin_ip="${ORIGIN_IP:-$(public_health_origin_ip)}"
if [[ -n "$origin_ip" ]]; then
  log_ok "Origin-IP ist für direkte DNS-/Signaling-Prüfungen verfügbar."
else
  log_fail "Origin-IP konnte nicht ermittelt werden."
fi

if [[ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || true)" == "true" ]]; then
  log_ok "Container läuft."
else
  log_fail "Container fehlt oder läuft nicht."
fi

loopback_code="$(
  curl -sS -o /dev/null --connect-timeout 3 --max-time 5 \
    -w '%{http_code}' "$LOOPBACK_URL" 2>/dev/null || true
)"
if accepted_livekit_http_code "$loopback_code"; then
  log_ok "Loopback-Signaling antwortet mit zulässigem HTTP-Status (${loopback_code})."
else
  log_fail "Loopback-Signaling antwortet nicht zulässig (HTTP ${loopback_code})."
fi

rtc_host="$(rtc_host_from_env 2>/dev/null || true)"
if [[ -n "$rtc_host" ]]; then
  log_ok "LIVEKIT_WS_URL beschreibt einen WSS-Host ohne abweichenden Pfad."
else
  log_fail "LIVEKIT_WS_URL ist keine gültige WSS-Host-URL."
fi

configured_api_key="$(env_get LIVEKIT_API_KEY 2>/dev/null || true)"
turn_host="$(livekit_config_contract "$configured_api_key" 2>/dev/null || true)"
if [[ -n "$turn_host" ]]; then
  log_ok "LiveKit-Config enthält RTC, TURN und den Webhook-Vertrag."
else
  log_fail "LiveKit-Config enthält nicht den vollständigen RTC-, TURN- und Webhook-Vertrag."
fi

if [[ -n "$origin_ip" && -n "$rtc_host" ]]; then
  if public_health_media_dns_matches_origin \
    "$rtc_host" "$origin_ip" "$ORIGIN_IPV6"
  then
    log_ok "RTC-DNS stimmt für A/AAAA mit der Origin-Konfiguration überein."
  else
    log_fail "RTC-DNS stimmt für A/AAAA nicht mit der Origin-Konfiguration überein."
  fi
fi

if [[ -n "$origin_ip" && -n "$turn_host" ]]; then
  if public_health_media_dns_matches_origin \
    "$turn_host" "$origin_ip" "$ORIGIN_IPV6"
  then
    log_ok "TURN-DNS stimmt für A/AAAA mit der Origin-Konfiguration überein."
  else
    log_fail "TURN-DNS stimmt für A/AAAA nicht mit der Origin-Konfiguration überein."
  fi
fi

if [[ -n "$origin_ip" && -n "$rtc_host" ]]; then
  if signaling_auth_challenge_ok "$rtc_host" "$origin_ip"; then
    log_ok "LiveKit-Signaling-Route/Auth-Challenge lehnt den ungültigen Token erwartungsgemäß mit HTTP 401 ab."
  else
    log_fail "LiveKit-Signaling-Route/Auth-Challenge ist fehlgeschlagen."
  fi
fi

if docker_bindings_valid 2>/dev/null; then
  log_ok "Docker veröffentlicht 7881/tcp, 3478/udp und 50000-50050/udp; 7880 bleibt auf Loopback."
else
  log_fail "Docker-Portbindungen oder read-only LiveKit-Config-Mount sind unvollständig."
fi

if ss -H -ltn 'sport = :7881' | grep -q .; then
  log_ok "TCP 7881 lauscht auf dem Host."
else
  log_fail "TCP 7881 lauscht nicht auf dem Host."
fi

ufw_status="$(ufw status 2>/dev/null || true)"
if grep -qi '^Status:[[:space:]]*active' <<<"$ufw_status"; then
  log_ok "Firewall ist aktiv."
else
  log_fail "Firewall ist nicht aktiv oder ihr Status ist nicht lesbar."
fi
for rule in '7881/tcp' '3478/udp' '50000:50050/udp'; do
  if firewall_anywhere_rule_present "$ufw_status" "$rule"; then
    log_ok "Firewall erlaubt ${rule} uneingeschränkt für Anywhere."
  else
    log_fail "Firewall-Regel ${rule} für uneingeschränktes Anywhere fehlt."
  fi
done
if firewall_rule_present "$ufw_status" '7880' \
  || firewall_rule_present "$ufw_status" '7880/tcp'
then
  log_fail "Firewall öffnet 7880 unerwartet öffentlich."
else
  log_ok "Firewall öffnet 7880 nicht öffentlich."
fi

printf '%s\n' \
  "[smoke-livekit] HINWEIS: Die Signaling-Route/Auth-Challenge ist kein erfolgreicher Browser-Call." \
  "[smoke-livekit] HINWEIS: UDP wurde anhand Docker inspect, abschnittsbezogener Config und Firewall geprüft; dieser Smoke hat keinen aktiven UDP-Datenfluss getestet."

if ((FAILURES > 0)); then
  printf '[smoke-livekit] ERGEBNIS: %d Prüfung(en) fehlgeschlagen.\n' "$FAILURES" >&2
  exit 1
fi

printf '%s\n' "[smoke-livekit] ERGEBNIS: alle read-only Prüfungen erfolgreich."

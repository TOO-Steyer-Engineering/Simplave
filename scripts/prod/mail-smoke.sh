#!/usr/bin/env bash
# Versandprüfung nach dem Deploy: Testpostfach schickt eine Mail an sich selbst (Einstellungen →
# Daten & Hosting → Status → Überwachung). Ohne Testpostfach passiert nichts. Nie fatal.
set -uo pipefail

APP_DIR="${APP_DIR:-/opt/easyerp}"
CONFIG="${APP_DIR}/data/runtime-config.json"
PORT="${APP_PORT:-3500}"
LABEL="${1:-}"

log() { echo "[mail-smoke] $*"; }

token="$(python3 -c 'import json,sys
c=json.load(open(sys.argv[1]))
print(((c.get("mail") or c.get("mailService") or {}).get("serviceToken") or "").strip())' "$CONFIG" 2>/dev/null || true)"
if [[ -z "$token" ]]; then
  log "kein Mail-Dienst eingerichtet – übersprungen"
  exit 0
fi

out="$(curl -sS --max-time 170 -X POST "http://127.0.0.1:${PORT}/api/internal/mail-smoke" \
  -H "Authorization: Bearer ${token}" -H "Content-Type: application/json" \
  --data "{\"label\":\"${LABEL//\"/}\"}" 2>&1)" || { log "WARN: Prüfung nicht erreichbar: ${out:0:300}"; exit 0; }

status="$(printf '%s' "$out" | python3 -c 'import json,sys
try:
  d=json.load(sys.stdin); print(d.get("status","?"), d.get("ms",""), (d.get("error") or "")[:300])
except Exception: print("?")' 2>/dev/null)"
case "$status" in
  sent*) log "✔ Testmail verschickt (${status#sent })" ;;
  not_configured*) log "kein Testpostfach gewählt – übersprungen" ;;
  *) log "WARN: Versand gestört: ${status}" ;;
esac
exit 0

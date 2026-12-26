#!/usr/bin/env bash
# EasyERP — Statische Dateien unter public/ ohne Rebuild deployen.
#
# Next.js serviert public/ zur Laufzeit; kein next build nötig.
#
# Vom Laptop (Repo-Root):
#   DEPLOY_HOST=root@203.0.113.10 scripts/prod/sync-static.sh public/favicon.ico
#   DEPLOY_HOST=root@203.0.113.10 scripts/prod/sync-static.sh public/icons/
#
# Auf dem Server (Dateien liegen schon im Live-Baum):
#   bash /opt/easyerp/scripts/prod/sync-static.sh public/favicon.ico
#
set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-}"
REMOTE_APP="${REMOTE_APP_DIR:-/opt/easyerp}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

log()  { echo "[easyerp-sync-static] $*"; }
ok()   { echo "[easyerp-sync-static] ✔ $*"; }
die()  { echo "[easyerp-sync-static] FEHLER: $*" >&2; exit 1; }

usage() {
  sed -n '2,12p' "$0"
  exit 0
}

[[ "${1:-}" == "--help" || "${1:-}" == "-h" ]] && usage
[[ $# -gt 0 ]] || die "Mindestens ein Pfad unter public/ angeben."

paths=()
for arg in "$@"; do
  case "$arg" in
    public/*) paths+=("$arg") ;;
    *) die "Nur Pfade unter public/ erlaubt, erhalten: $arg" ;;
  esac
done

if [[ -n "$DEPLOY_HOST" ]]; then
  for rel in "${paths[@]}"; do
    local_path="${REPO_ROOT}/${rel}"
    [[ -e "$local_path" ]] || die "Lokal nicht gefunden: $local_path"
    remote_path="${REMOTE_APP}/${rel}"
    log "rsync ${rel} → ${DEPLOY_HOST}:${remote_path}"
    if [[ -d "$local_path" ]]; then
      rsync -av --delete "${local_path}/" "${DEPLOY_HOST}:${remote_path}/"
    else
      rsync -av "${local_path}" "${DEPLOY_HOST}:${remote_path}"
    fi
  done
  ok "Statische Dateien auf ${DEPLOY_HOST} aktualisiert (kein Restart nötig)."
  exit 0
fi

# Server-Modus: Pfade relativ zu REMOTE_APP (z. B. nach manuellem Kopieren)
if [[ "$(id -u)" -ne 0 ]]; then
  die "Ohne DEPLOY_HOST als root auf dem Server ausführen oder DEPLOY_HOST setzen."
fi

for rel in "${paths[@]}"; do
  src="${REMOTE_APP}/${rel}"
  [[ -e "$src" ]] || die "Nicht gefunden: $src"
  ok "${rel} liegt unter ${REMOTE_APP} — direkt auslieferbar, kein Build."
done

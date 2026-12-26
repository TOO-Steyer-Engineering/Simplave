#!/usr/bin/env bash
# EasyERP — Deploy vom Entwickler-Laptop.
#
#   scripts/prod/deploy-from-laptop.sh fast    # UI-Änderungen (~5–8 Min auf Server)
#   scripts/prod/deploy-from-laptop.sh full    # inkl. npm ci wenn lockfile geändert
#   scripts/prod/deploy-from-laptop.sh static public/favicon.ico
#
# Umgebung:
#   DEPLOY_HOST=root@<server>   (Pflicht)
#   REMOTE_APP_DIR=/opt/easyerp     (Default)
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEPLOY_HOST="${DEPLOY_HOST:?DEPLOY_HOST setzen, z. B. root@203.0.113.10}"
REMOTE_APP="${REMOTE_APP_DIR:-/opt/easyerp}"
REMOTE_STAGING="${REMOTE_STAGING_DIR:-/opt/easyerp-staging}"
EXCLUDES_FILE="${REPO_ROOT}/scripts/prod/rsync-excludes.txt"
MODE="${1:-fast}"

log()  { echo "[easyerp-deploy-laptop] $*"; }
ok()   { echo "[easyerp-deploy-laptop] ✔ $*"; }
die()  { echo "[easyerp-deploy-laptop] FEHLER: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Nutzung:
  scripts/prod/deploy-from-laptop.sh fast
  scripts/prod/deploy-from-laptop.sh full
  scripts/prod/deploy-from-laptop.sh static public/<datei>

fast  — rsync + deploy-fast.sh (node_modules/.next-Cache wiederverwenden)
full  — rsync + deploy-prod.sh (npm ci nur bei geändertem package-lock)
static — nur public/-Dateien, kein Build
EOF
  exit 0
}

[[ "$MODE" == "--help" || "$MODE" == "-h" ]] && usage

cd "$REPO_ROOT"
[[ -f "$EXCLUDES_FILE" ]] || die "Fehlt: $EXCLUDES_FILE"

# Der Build läuft minutenlang ohne Ausgabe; ohne Keepalive kappen NAT-Router (Azure bei
# GitHub Actions nach 4 Minuten) die stille Verbindung und der Deploy bricht ab (Oktober 2026).
SSH_KEEPALIVE=(-o ServerAliveInterval=30 -o ServerAliveCountMax=20)

write_build_stamp() {
  local sha="${BUILD_SHA:-}"
  local ref="${BUILD_REF:-}"
  if [[ -z "$sha" ]]; then
    sha="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || true)"
  fi
  if [[ -z "$ref" ]]; then
    ref="$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || true)"
  fi
  # Vorläufig: deploy-prod.sh macht daraus build-stamp.json erst nach gelungenem Tausch.
  SHA="$sha" REF="$ref" python3 - "$REPO_ROOT/build-stamp.pending.json" <<'PY'
import json, os, sys
from datetime import datetime, timezone
sha = os.environ.get("SHA") or None
ref = os.environ.get("REF") or None
payload = {
    "sha": sha,
    "short": sha[:8] if sha else None,
    "ref": ref,
    "builtAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
with open(sys.argv[1], "w", encoding="utf-8") as handle:
    json.dump(payload, handle, indent=2)
    handle.write("\n")
PY
  log "Build-Stempel (vorläufig) ${sha:-unbekannt}"
}

rsync_to_live() {
  write_build_stamp
  log "rsync → ${DEPLOY_HOST}:${REMOTE_APP}/"
  rsync -az --delete --exclude-from="$EXCLUDES_FILE" \
    ./ "${DEPLOY_HOST}:${REMOTE_APP}/"
  ok "Quellcode auf Server (Live)"
}

rsync_to_staging() {
  write_build_stamp
  log "rsync → ${DEPLOY_HOST}:${REMOTE_STAGING}/ (direkt, ohne Live-Umweg)"
  rsync -az --delete --exclude-from="$EXCLUDES_FILE" \
    ./ "${DEPLOY_HOST}:${REMOTE_STAGING}/"
  ok "Quellcode auf Server (Staging)"
}

case "$MODE" in
  static)
    shift || true
    [[ $# -gt 0 ]] || die "static braucht mindestens einen Pfad, z. B. public/favicon.ico"
    DEPLOY_HOST="$DEPLOY_HOST" REMOTE_APP_DIR="$REMOTE_APP" \
      bash "${REPO_ROOT}/scripts/prod/sync-static.sh" "$@"
    ;;
  fast)
    rsync_to_staging
    log "Starte deploy-fast.sh auf Server (SKIP_LIVE_SYNC, Turbopack) …"
    ssh "${SSH_KEEPALIVE[@]}" "$DEPLOY_HOST" "SKIP_LIVE_SYNC=1 DOMAIN='${DOMAIN:-}' bash ${REMOTE_STAGING}/scripts/prod/deploy-fast.sh"
    ok "Fast-Deploy fertig"
    ;;
  full)
    rsync_to_live
    log "Starte deploy-prod.sh auf Server …"
    ssh "${SSH_KEEPALIVE[@]}" "$DEPLOY_HOST" "REUSE_NEXT_CACHE='${REUSE_NEXT_CACHE:-1}' DOMAIN='${DOMAIN:-}' bash ${REMOTE_APP}/scripts/prod/deploy-prod.sh"
    ok "Full-Deploy fertig"
    ;;
  *)
    die "Unbekannter Modus: $MODE (fast | full | static)"
    ;;
esac

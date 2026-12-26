#!/usr/bin/env bash
# EasyERP — Update ohne langen Ausfall.
#
# Baut in /opt/easyerp-staging, während die Live-Instanz weiterläuft.
# Erst danach kurzer Swap + Restart von easyerp (nicht caddy/docker).
#
# Erstinstallation bleibt scripts/prod/install-prod.sh.
#
# Nutzung (als root auf dem Server):
#   bash /opt/easyerp/scripts/prod/deploy-prod.sh
#
# Overlay von einem Laptop: Quellbaum nach /opt/easyerp rsyncen
# (nicht .next / node_modules / data), danach dieses Skript.
# Optional: GIT_UPDATE=1 zieht in Staging von origin (nicht live).
#
# Schneller UI-Deploy (ohne npm ci, mit .next-Cache):
#   bash scripts/prod/deploy-fast.sh
# Oder vom Laptop: scripts/prod/deploy-from-laptop.sh fast
#
# Nur public/-Dateien (Sekunden, kein Build):
#   scripts/prod/sync-static.sh public/favicon.ico
#
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/easyerp}"
STAGING_DIR="${STAGING_DIR:-/opt/easyerp-staging}"
PREV_DIR="${PREV_DIR:-/opt/easyerp-prev}"
APP_USER="${APP_USER:-easyerp}"
APP_PORT="${APP_PORT:-3500}"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
SIMPLAVE_PROD_LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib"
# shellcheck source=scripts/prod/lib/domain.sh
source "${SIMPLAVE_PROD_LIB}/domain.sh"
DOMAIN="$(resolve_domain || true)"
export DOMAIN
LIVEKIT_CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-/etc/easyerp/livekit-runtime.yaml}"
GIT_REF="${GIT_REF:-main}"
GIT_URL="${GIT_URL:-}"
GIT_REPO_SLUG="${GIT_REPO_SLUG:-}"
DEPLOY_KEY="${DEPLOY_KEY:-/root/.ssh/easyerp_deploy}"
SKIP_CLONE="${SKIP_CLONE:-1}"
GIT_UPDATE="${GIT_UPDATE:-0}"
SKIP_BUILD="${SKIP_BUILD:-0}"
SKIP_LIVEKIT_SWAP="${SKIP_LIVEKIT_SWAP:-0}"
SKIP_NPM_CI="${SKIP_NPM_CI:-0}"
FORCE_NPM_CI="${FORCE_NPM_CI:-0}"
REUSE_NEXT_CACHE="${REUSE_NEXT_CACHE:-1}"
USE_TURBO_BUILD="${USE_TURBO_BUILD:-0}"
BUILD_SCRIPT="${BUILD_SCRIPT:-}"
SKIP_LIVE_SYNC="${SKIP_LIVE_SYNC:-0}"
SKIP_SYSTEMD="${SKIP_SYSTEMD:-0}"
SKIP_MIGRATIONS="${SKIP_MIGRATIONS:-0}"
SYNC_EXCLUDES=(.next node_modules node_modules.old node_modules.broken node_modules.broken.* data tmp marketing-site Simplave)

log()  { echo "[easyerp-deploy] $*" ; }
ok()   { echo "[easyerp-deploy] ✔ $*" ; }
die()  { echo "[easyerp-deploy] FEHLER: $*" >&2; exit 1; }

need_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    die "Bitte als root ausführen."
  fi
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Befehl fehlt: $1"
}

assert_distinct_dirs() {
  [[ "$STAGING_DIR" != "$APP_DIR" ]] || die "STAGING_DIR darf nicht APP_DIR sein."
  [[ "$PREV_DIR" != "$APP_DIR" ]] || die "PREV_DIR darf nicht APP_DIR sein."
  [[ "$PREV_DIR" != "$STAGING_DIR" ]] || die "PREV_DIR darf nicht STAGING_DIR sein."
  case "$STAGING_DIR" in
    "$APP_DIR"/*) die "STAGING_DIR darf nicht unter APP_DIR liegen." ;;
  esac
}

print_plan() {
  python3 - "$APP_DIR" "$STAGING_DIR" "$PREV_DIR" <<'PY'
import json, os, sys
live, staging, prev = sys.argv[1], sys.argv[2], sys.argv[3]
print(json.dumps({
    "liveDir": live,
    "stagingDir": staging,
    "previousDir": prev,
    "buildDir": staging,
    "syncExcludes": [".next", "node_modules", "data", "tmp", "marketing-site", "Simplave"],
    "preserveFromLive": ["data"],
    "restart": ["easyerp"],
    "doNotRestart": ["caddy", "docker"],
    "fastPath": {
        "skipNpmCiWhenLockfileUnchanged": True,
        "reuseNextCache": os.environ.get("REUSE_NEXT_CACHE", "1") == "1",
        "script": "scripts/prod/deploy-fast.sh",
    },
}, separators=(",", ":")))
PY
}

lockfile_digest() {
  local file="$1"
  if [[ ! -f "$file" ]]; then
    echo "missing"
    return 0
  fi
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  else
    shasum -a 256 "$file" | awk '{print $1}'
  fi
}

# Hash des package-lock, mit dem ein node_modules-Baum installiert wurde (Marker).
installed_lock_hash() {
  local marker="$1/node_modules/.easyerp-lockfile-hash"
  if [[ -f "$marker" ]]; then
    tr -d '[:space:]' < "$marker"
  else
    echo "missing"
  fi
}

# Marker neu schreiben, ohne einen per Hardlink geteilten Marker (cp -al von Live) mitzuändern.
write_lock_marker() {
  local dir="$1"
  local marker="${dir}/node_modules/.easyerp-lockfile-hash"
  rm -f "$marker"
  lockfile_digest "${dir}/package-lock.json" > "$marker"
}

# Liegen alle Pakete aus package.json in node_modules? Fängt einen Marker ab, der einen
# neuen Lockfile-Stand behauptet, obwohl die Pakete fehlen (Deploy-Fehler Oktober 2026).
# $1: Verzeichnis mit node_modules, $2: Verzeichnis mit der maßgeblichen package.json (Standard $1).
node_modules_satisfies_package_json() {
  local dir="$1"
  local pkg_dir="${2:-$1}"
  [[ -d "${dir}/node_modules" && -f "${pkg_dir}/package.json" ]] || return 1
  python3 - "$dir" "$pkg_dir" <<'PY'
import json, os, sys
root, pkg_dir = sys.argv[1], sys.argv[2]
with open(os.path.join(pkg_dir, "package.json"), encoding="utf-8") as handle:
    pkg = json.load(handle)
names = list((pkg.get("dependencies") or {}).keys()) + list((pkg.get("devDependencies") or {}).keys())
missing = [n for n in names if not os.path.isfile(os.path.join(root, "node_modules", n, "package.json"))]
if missing:
    print("[easyerp-deploy] node_modules unvollständig: " + ", ".join(missing[:10]), file=sys.stderr)
    sys.exit(1)
PY
}

should_run_npm_ci() {
  if [[ "$FORCE_NPM_CI" == "1" ]]; then
    return 0
  fi
  local staging_lock="${STAGING_DIR}/package-lock.json"
  local live_modules="${APP_DIR}/node_modules"
  if [[ ! -d "$live_modules" ]]; then
    return 0
  fi
  # Live-Pakete passen nicht zur package.json: Wiederverwenden würde den Build brechen,
  # auch im Fast-Modus (SKIP_NPM_CI) nicht überspringen.
  if [[ -f "${STAGING_DIR}/package.json" ]] && ! node_modules_satisfies_package_json "$APP_DIR" "$STAGING_DIR"; then
    log "Live-node_modules erfüllt die neue package.json nicht — npm ci nötig"
    return 0
  fi
  if [[ "$SKIP_NPM_CI" == "1" ]]; then
    return 1
  fi
  if [[ ! -f "$staging_lock" ]]; then
    return 0
  fi
  # Verglichen wird mit dem Stand, mit dem Live installiert wurde (Marker in node_modules),
  # nicht mit Live/package-lock.json: den hat der rsync vor diesem Skript schon ersetzt.
  local staging_hash installed_hash
  staging_hash="$(lockfile_digest "$staging_lock")"
  installed_hash="$(installed_lock_hash "$APP_DIR")"
  if [[ "$staging_hash" == "$installed_hash" ]]; then
    return 1
  fi
  log "package-lock geändert (installiert: ${installed_hash:0:12}, neu: ${staging_hash:0:12})"
  return 0
}

copy_tree_fast() {
  local src="$1"
  local dest="$2"
  local label="${3:-$(basename "$dest")}"
  rm -rf "$dest"
  if cp -al "$src" "$dest" 2>/dev/null; then
    ok "${label} per Hardlink von Live (schnell)"
    return
  fi
  log "${label}: Hardlink nicht möglich — rsync …"
  mkdir -p "$dest"
  rsync -a "${src}/" "${dest}/"
  ok "${label} per rsync von Live"
}

reuse_live_node_modules() {
  local src="${APP_DIR}/node_modules"
  local dest="${STAGING_DIR}/node_modules"
  local staging_lock="${STAGING_DIR}/package-lock.json"
  local marker="${dest}/.easyerp-lockfile-hash"
  [[ -d "$src" ]] || die "node_modules-Wiederverwendung, aber ${src} fehlt (FORCE_NPM_CI=1 oder npm ci nötig)."
  if [[ -d "$dest" && -f "$marker" && -f "$staging_lock" ]]; then
    local current_hash
    current_hash="$(lockfile_digest "$staging_lock")"
    if [[ "$(installed_lock_hash "$STAGING_DIR")" == "$current_hash" ]] \
      && node_modules_satisfies_package_json "$STAGING_DIR"; then
      ok "node_modules in Staging bereits aktuell"
      return
    fi
  fi
  log "Übernehme node_modules von Live (package-lock unverändert) …"
  copy_tree_fast "$src" "$dest" "node_modules"
  # Der Marker kommt aus Live mit; er gilt, weil should_run_npm_ci den Stand geprüft hat.
}

reuse_live_next_cache() {
  if [[ "$REUSE_NEXT_CACHE" != "1" ]]; then
    ok ".next-Cache übersprungen (REUSE_NEXT_CACHE=0)"
    return
  fi
  local src="${APP_DIR}/.next"
  if [[ ! -d "$src" ]]; then
    log "Kein .next auf Live — Build ohne Cache"
    return
  fi
  log "Übernehme .next-Cache von Live für inkrementellen Build …"
  copy_tree_fast "$src" "${STAGING_DIR}/.next" ".next-Cache"
}

resolve_build_script() {
  if [[ -n "$BUILD_SCRIPT" ]]; then
    return 0
  fi
  if [[ "$USE_TURBO_BUILD" == "1" ]]; then
    BUILD_SCRIPT="build:turbo"
  else
    BUILD_SCRIPT="build"
  fi
}

strip_non_app_trees() {
  local root="$1"
  if [[ -e "${root}/marketing-site" ]]; then
    rm -rf "${root}/marketing-site"
    log "marketing-site/ entfernt (kein Bestandteil des EasyERP-Deploys)"
  fi
  if [[ -e "${root}/Simplave" ]]; then
    rm -rf "${root}/Simplave"
    log "Simplave/ entfernt (kein Bestandteil des EasyERP-Deploys)"
  fi
}

sync_live_to_staging() {
  if [[ "$SKIP_LIVE_SYNC" == "1" ]]; then
    [[ -d "$STAGING_DIR" ]] || die "SKIP_LIVE_SYNC=1 aber $STAGING_DIR fehlt"
    ok "Live-Sync übersprungen ($STAGING_DIR)"
    return
  fi
  [[ -d "$APP_DIR" ]] || die "Live-Verzeichnis fehlt: $APP_DIR"
  if ! command -v rsync >/dev/null 2>&1; then
    log "Installiere rsync …"
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq rsync >/dev/null
  fi
  mkdir -p "$STAGING_DIR"
  local args=()
  local exclude
  for exclude in "${SYNC_EXCLUDES[@]}"; do
    args+=(--exclude "$exclude")
  done
  log "Synchronisiere $APP_DIR → $STAGING_DIR (ohne .next/node_modules/data) …"
  rsync -a --delete "${args[@]}" "${APP_DIR}/" "${STAGING_DIR}/"
  ok "Staging-Quelle bereit"
}

git_update_staging() {
  if [[ "$GIT_UPDATE" != "1" && "$SKIP_CLONE" == "1" ]]; then
    ok "Git-Update übersprungen"
    return
  fi
  [[ -d "${STAGING_DIR}/.git" ]] || die "GIT_UPDATE=1 aber ${STAGING_DIR}/.git fehlt"

  local clone_url="$GIT_URL"
  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    [[ -n "$GIT_REPO_SLUG" ]] || die "GIT_REPO_SLUG fehlt (owner/repo)."
    clone_url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GIT_REPO_SLUG}.git"
    unset GIT_SSH_COMMAND
    git -C "$STAGING_DIR" remote set-url origin "$clone_url"
  else
    export GIT_SSH_COMMAND="ssh -i ${DEPLOY_KEY} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
  fi

  log "Git-Update in Staging ($GIT_REF) …"
  git -C "$STAGING_DIR" fetch --depth 1 origin "$GIT_REF"
  git -C "$STAGING_DIR" checkout -B "$GIT_REF" "FETCH_HEAD"
  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    git -C "$STAGING_DIR" remote set-url origin "https://github.com/${GIT_REPO_SLUG}.git"
  fi
  ok "Staging auf $GIT_REF"
}

ensure_npmrc() {
  # Nur das öffentliche npm-Registry; keine privaten Pakete.
  printf 'registry=https://registry.npmjs.org/\n' > "${STAGING_DIR}/.npmrc"
  ok ".npmrc geschrieben"
}

npm_install_and_build_staging() {
  [[ "$STAGING_DIR" != "$APP_DIR" ]] || die "Build darf nicht in APP_DIR laufen."
  cd "$STAGING_DIR"
  local here
  here="$(pwd -P)"
  local staging_real
  staging_real="$(cd "$STAGING_DIR" && pwd -P)"
  [[ "$here" == "$staging_real" ]] || die "Build-CWD ist nicht Staging ($here)."

  strip_non_app_trees "$STAGING_DIR"
  ensure_npmrc

  # Nur kaputte Reste wegräumen. Gesundes node_modules bleibt für Build-Retries.
  local leftover dest
  shopt -s nullglob
  for leftover in "${STAGING_DIR}/node_modules.old" "${STAGING_DIR}"/node_modules.broken*; do
    [[ -e "$leftover" ]] || continue
    dest="/var/tmp/easyerp-staging-junk-$(date +%s)-$(basename "$leftover")"
    log "Verschiebe Staging-Rest ${leftover} → ${dest}"
    mv "$leftover" "$dest" || true
  done
  shopt -u nullglob

  if should_run_npm_ci; then
    log "npm ci in Staging (package-lock geändert oder erzwungen) …"
    if [[ -f package-lock.json ]]; then
      NODE_ENV=development npm ci --ignore-scripts
    else
      NODE_ENV=development npm install
    fi
    write_lock_marker "$STAGING_DIR"
    ok "npm ci fertig"
  else
    reuse_live_node_modules
  fi

  if [[ "$SKIP_BUILD" == "1" ]]; then
    ok "Build übersprungen"
    return
  fi

  reuse_live_next_cache

  if [[ -f "$ENV_FILE" ]]; then
    local env_runner="${STAGING_DIR}/scripts/prod/lib/run-with-systemd-env.py"
    [[ -f "$env_runner" ]] || die "Sicherer Env-Runner fehlt: $env_runner"
    resolve_build_script
    log "npm run ${BUILD_SCRIPT} in $STAGING_DIR (Live bleibt erreichbar) …"
    python3 "$env_runner" "$ENV_FILE" npm run "$BUILD_SCRIPT"
  else
    resolve_build_script
    log "npm run ${BUILD_SCRIPT} in $STAGING_DIR (Live bleibt erreichbar) …"
    npm run "$BUILD_SCRIPT"
  fi

  ok "Staging-Build fertig"
}

# Ausstehende Datenbank-Migrationen vor dem Tausch anwenden (wie „Schema migrieren“ in der App).
# Neuer Code braucht das neue Schema; schlägt es fehl, bleibt die alte Version live.
apply_migrations_staging() {
  if [[ "$SKIP_MIGRATIONS" == "1" ]]; then
    log "Migrationen übersprungen (SKIP_MIGRATIONS=1)"
    return
  fi
  local config="${APP_DIR}/data/runtime-config.json"
  local db_url
  db_url="$(python3 -c 'import json,sys
c=json.load(open(sys.argv[1]))
print(((c.get("database") or {}).get("databaseUrl") or (c.get("supabase") or {}).get("databaseUrl") or "").strip())' "$config" 2>/dev/null || true)"
  if [[ -z "$db_url" ]]; then
    log "Keine Datenbank in ${config} – Migrationen übersprungen"
    return
  fi
  log "Wende ausstehende Migrationen an …"
  if ! (cd "$STAGING_DIR" && DATABASE_URL="$db_url" timeout 900 npx --no-install tsx scripts/apply-pending-migrations.ts); then
    die "Migrationen fehlgeschlagen – alte Version bleibt live. In der App: Daten & Hosting → Status → Datenbank prüfen."
  fi
  ok "Datenbank-Schema aktuell"
}

restore_live_data() {
  rm -rf "${APP_DIR}/data"
  if [[ -d "${PREV_DIR}/data" ]]; then
    mv "${PREV_DIR}/data" "${APP_DIR}/data"
  else
    mkdir -p "${APP_DIR}/data"
  fi
  mkdir -p "${APP_DIR}/tmp"
}

prepare_staging_permissions() {
  if [[ "$SKIP_SYSTEMD" == "1" ]]; then
    return
  fi
  log "Bereite Staging-Rechte vor (Live bleibt online) …"
  chown -R "${APP_USER}:${APP_USER}" "$STAGING_DIR"
  mkdir -p "${STAGING_DIR}/data" "${STAGING_DIR}/tmp"
  chown -R "${APP_USER}:${APP_USER}" "${STAGING_DIR}/data" "${STAGING_DIR}/tmp"
  ok "Staging-Rechte gesetzt"
}

queue_tree_cleanup() {
  local target="$1"
  [[ -e "$target" ]] || return 0
  local archive="/var/tmp/easyerp-deploy-junk-$(date +%s)-$(basename "$target")"
  log "Alten Stand auslagern → ${archive} (Löschung im Hintergrund) …"
  mv "$target" "$archive"
  nohup rm -rf "$archive" >/var/tmp/easyerp-deploy-junk.log 2>&1 &
  ok "Aufräumen im Hintergrund gestartet"
}

# Offene Tabs laden nach dem Deploy noch Programmteile der alten Version nach
# ("Loading chunk failed"). Die Dateinamen enthalten einen Hash, deshalb können
# alte und neue nebeneinander liegen. Alte Teile bleiben 14 Tage erhalten.
carry_previous_static_chunks() {
  local old_static="${APP_DIR}/.next/static"
  local new_static="${STAGING_DIR}/.next/static"
  [[ -d "$old_static" && -d "$new_static" ]] || return 0
  local current_list
  current_list="$(mktemp)"
  (cd "$new_static" && find . -type f) >"$current_list"
  cp -an "${old_static}/." "${new_static}/" 2>/dev/null || log "Alte Programmteile nicht vollständig übernommen"
  # Nur übernommene Altdateien löschen, nie Dateien des neuen Builds.
  (cd "$new_static" && find . -type f -mtime +14 | grep -vxFf "$current_list" | xargs -r rm -f) || true
  rm -f "$current_list"
  chown -R "${APP_USER}:${APP_USER}" "$new_static" 2>/dev/null || true
  ok "Programmteile der Vorversion übernommen"
}

swap_release() {
  assert_distinct_dirs
  [[ -d "$STAGING_DIR" ]] || die "Staging fehlt: $STAGING_DIR"
  [[ -d "$APP_DIR" ]] || die "Live fehlt: $APP_DIR"

  prepare_staging_permissions
  carry_previous_static_chunks

  # Vorherigen Rollback-Stand nicht synchron löschen (5+ GB) — erst umbenennen.
  local old_prev=""
  if [[ -e "$PREV_DIR" ]]; then
    old_prev="$PREV_DIR"
    local prev_archive="${PREV_DIR}.retiring.$$"
    mv "$PREV_DIR" "$prev_archive"
    old_prev="$prev_archive"
  fi

  if [[ "$SKIP_SYSTEMD" != "1" ]]; then
    log "Stoppe easyerp für den Swap (nur Verzeichnis-Tausch) …"
    systemctl stop easyerp
  fi

  mv "$APP_DIR" "$PREV_DIR"
  mv "$STAGING_DIR" "$APP_DIR"
  restore_live_data

  if [[ "$SKIP_SYSTEMD" != "1" ]]; then
    mkdir -p "${APP_DIR}/data" "${APP_DIR}/tmp"
    chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}/data" "${APP_DIR}/tmp"
    log "Starte easyerp …"
    systemctl start easyerp
  fi

  if [[ -n "$old_prev" ]]; then
    queue_tree_cleanup "$old_prev"
  fi

  ok "Swap $PREV_DIR ← alt, $APP_DIR ← neu"
}

rollback_to_previous() {
  [[ -d "$PREV_DIR" ]] || die "Kein vorheriger Stand unter $PREV_DIR."
  log "Rollback auf $PREV_DIR …"
  if [[ "$SKIP_SYSTEMD" != "1" ]]; then
    systemctl stop easyerp || true
  fi
  # data/ liegt nach dem Swap im neuen Live-Baum und muss mit zurück.
  if [[ -d "${APP_DIR}/data" ]]; then
    rm -rf "${PREV_DIR}/data"
    mv "${APP_DIR}/data" "${PREV_DIR}/data"
  fi
  if [[ -d "$APP_DIR" ]]; then
    rm -rf "${APP_DIR}.failed"
    mv "$APP_DIR" "${APP_DIR}.failed"
  fi
  mv "$PREV_DIR" "$APP_DIR"
  # Der Stempel des gescheiterten Stands darf nie nachträglich gültig werden.
  rm -f "${APP_DIR}/build-stamp.pending.json"
  if [[ "$SKIP_SYSTEMD" != "1" ]]; then
    chown -R "${APP_USER}:${APP_USER}" "$APP_DIR"
    systemctl start easyerp
  fi
  die "Neuer Stand ungesund — Rollback ausgeführt (${APP_DIR}.failed liegt noch)."
}

check_livekit_host_before_swap() {
  local script="${STAGING_DIR}/scripts/prod/check-livekit-host.sh"
  if [[ ! -f "$script" ]]; then
    echo "[easyerp-deploy] FEHLER: LiveKit-Host-Preflight in Staging fehlt: $script" >&2
    echo "[easyerp-deploy] HINWEIS: Host zuerst mit scripts/prod/install-prod.sh bootstrappen." >&2
    return 1
  fi
  log "Prüfe LiveKit-Host-Wiring read-only (alte App bleibt online) …"
  if ! ENV_FILE="$ENV_FILE" DOMAIN="$DOMAIN" bash "$script"; then
    echo "[easyerp-deploy] FEHLER: LiveKit-Host-Wiring fehlt oder ist veraltet; install-prod/Bootstrap erforderlich." >&2
    return 1
  fi
  ok "LiveKit Host-Preflight erfolgreich"
}

ensure_livekit_before_swap() {
  local script="${STAGING_DIR}/scripts/prod/ensure-livekit.sh"
  if [[ ! -f "$script" ]]; then
    echo "[easyerp-deploy] FEHLER: LiveKit-Ensure-Skript in Staging fehlt: $script" >&2
    return 1
  fi
  log "Gleiche LiveKit vor dem App-Swap ab (alte App bleibt online) …"
  if ! APP_DIR="$STAGING_DIR" ENV_FILE="$ENV_FILE" \
    LIVEKIT_CONFIG_PATH="$LIVEKIT_CONFIG_PATH" bash "$script"; then
    return 1
  fi
  ok "LiveKit pre-swap bereit"
}

swap_with_livekit() {
  if [[ "$SKIP_LIVEKIT_SWAP" == "1" ]]; then
    log "SKIP_LIVEKIT_SWAP=1 — App-Swap ohne LiveKit-Host-Abgleich"
    swap_release
    return
  fi
  check_livekit_host_before_swap || return 1
  ensure_livekit_before_swap || return 1
  # Erst nach erfolgreicher LiveKit-Readiness beginnt die kurze App-Downtime.
  swap_release
}

wait_health() {
  if [[ "$SKIP_LIVEKIT_SWAP" == "1" ]]; then
    log "SKIP_LIVEKIT_SWAP=1 — prüfe nur die App auf Port ${APP_PORT}"
    local i
    for i in $(seq 1 45); do
      if curl -fsS -o /dev/null --max-time 3 "http://127.0.0.1:${APP_PORT}/auth/login"; then
        ok "App antwortet"
        return 0
      fi
      sleep 1
    done
    echo "[easyerp-deploy] FEHLER: App antwortet nicht auf /auth/login" >&2
    return 1
  fi
  # Nach swap_release liegt der neue Stand unter APP_DIR (Staging-Pfad existiert nicht mehr).
  local health_lib="${APP_DIR}/scripts/prod/lib/public-health.sh"
  if [[ ! -f "$health_lib" ]]; then
    echo "[easyerp-deploy] FEHLER: Health-Lib fehlt: $health_lib" >&2
    return 1
  fi
  # shellcheck source=lib/public-health.sh
  source "$health_lib"
  local origin_ip
  origin_ip="$(public_health_origin_ip)"
  log "Warte auf App, Origin-TLS, LiveKit-HTTPS und direkte rtc/turn-DNS-Ziele (${origin_ip}) …"
  if public_health_wait "$DOMAIN" "$APP_PORT" "$origin_ip"; then
    ok "App und LiveKit-HTTPS über Origin ${origin_ip} erreichbar"
    public_health_warn_dns_proxy "$DOMAIN" "$origin_ip" || true
    return 0
  fi
  return 1
}

ensure_host_extras() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [[ -x "${script_dir}/ensure-ocr-packages.sh" ]]; then
    bash "${script_dir}/ensure-ocr-packages.sh"
  fi
  if [[ -x "${script_dir}/ensure-ollama-doc-vlm.sh" ]]; then
    bash "${script_dir}/ensure-ollama-doc-vlm.sh"
  elif [[ -x "${script_dir}/ensure-ollama-vision-model.sh" ]]; then
    bash "${script_dir}/ensure-ollama-vision-model.sh"
  fi
  if [[ -x "${script_dir}/ensure-cloudflare-dns-direct.sh" ]]; then
    bash "${script_dir}/ensure-cloudflare-dns-direct.sh" || true
  fi
}

ensure_designbook_env() {
  local domain="${DOMAIN:?DOMAIN fehlt}"
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [[ -f "$ENV_FILE" ]] && ! grep -qE '^[[:space:]]*DESIGNBOOK_PUBLIC_URL=' "$ENV_FILE"; then
    printf '\nDESIGNBOOK_PUBLIC_URL=https://designbook.%s\n' "$domain" >> "$ENV_FILE"
    log "DESIGNBOOK_PUBLIC_URL ergänzt"
  fi
  bash "${script_dir}/ensure-penpot.sh" --env-only
}

# Build-Stempel erst nach gelungenem Tausch: /api/build soll nur zeigen, was wirklich läuft.
promote_build_stamp() {
  local pending="${APP_DIR}/build-stamp.pending.json"
  if [[ -f "$pending" ]]; then
    mv -f "$pending" "${APP_DIR}/build-stamp.json"
    if [[ "$SKIP_SYSTEMD" != "1" ]]; then
      chown "${APP_USER}:${APP_USER}" "${APP_DIR}/build-stamp.json" || true
    fi
    ok "Build-Stempel aktualisiert"
  fi
}

# Nur ein Deploy zur Zeit: Bricht die SSH-Verbindung ab, läuft der alte Lauf auf dem Server
# weiter, und ein zweiter würde mitten in seinen Build und Tausch greifen (Oktober 2026).
take_deploy_lock() {
  exec 9>/var/lock/easyerp-deploy.lock
  if ! flock -n 9; then
    log "Ein anderer Deploy läuft noch — warte bis zu 30 Minuten …"
    flock -w 1800 9 || die "Anderer Deploy läuft seit über 30 Minuten — abgebrochen."
  fi
}

main() {
  need_root
  [[ -n "$DOMAIN" ]] || die "Domain unbekannt: DOMAIN setzen oder EASYERP_PUBLIC_APP_URL in ${ENV_FILE} eintragen."
  take_deploy_lock
  assert_distinct_dirs
  require_cmd npm
  require_cmd python3
  ensure_host_extras
  DEPLOY_START="$(date +%s)"
  log "Live=$APP_DIR Staging=$STAGING_DIR Prev=$PREV_DIR"
  log "npm: SKIP_NPM_CI=$SKIP_NPM_CI FORCE_NPM_CI=$FORCE_NPM_CI | build-cache: REUSE_NEXT_CACHE=$REUSE_NEXT_CACHE"
  sync_live_to_staging
  git_update_staging
  strip_non_app_trees "$STAGING_DIR"
  ensure_designbook_env
  npm_install_and_build_staging
  apply_migrations_staging
  swap_with_livekit
  if ! wait_health; then
    rollback_to_previous
  else
    promote_build_stamp
    bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/ensure-project-folder-templates.sh" || true
    bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/ensure-project-file-search-index.sh" || true
    bash "${APP_DIR}/scripts/prod/ensure-gotrue-sessions.sh" || \
      echo "[easyerp-deploy] WARN: Sitzungsdauer im Anmelde-Dienst nicht angepasst (alter Stand läuft weiter)." >&2
    bash "${APP_DIR}/scripts/prod/ensure-gotenberg.sh" || \
      echo "[easyerp-deploy] WARN: Gotenberg (PDF-Druck) nicht bereit – PDFs nutzen den eingebauten Renderer." >&2
    APP_DIR="$APP_DIR" bash "${APP_DIR}/scripts/prod/ensure-mail-service.sh" || \
      echo "[easyerp-deploy] WARN: Mail-Dienst wurde nicht aktualisiert (alter Stand läuft weiter)." >&2
    APP_DIR="$APP_DIR" APP_PORT="$APP_PORT" bash "${APP_DIR}/scripts/prod/mail-smoke.sh" "$(git -C "$APP_DIR" rev-parse --short HEAD 2>/dev/null || true)" || true
    APP_DIR="$APP_DIR" ENV_FILE="$ENV_FILE" DOMAIN="${DOMAIN}" \
      bash "${APP_DIR}/scripts/prod/ensure-penpot.sh" || \
      echo "[easyerp-deploy] WARN: Penpot (Designbook) wurde nicht gestartet." >&2
  fi
  ok "Deploy fertig in $(($(date +%s) - DEPLOY_START))s. caddy unverändert, LiveKit idempotent abgeglichen. Vorheriger Stand: $PREV_DIR"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  case "${1:-}" in
    --print-plan)
      print_plan
      ;;
    --swap)
      need_root
      swap_with_livekit
      ;;
    --rollback)
      need_root
      rollback_to_previous
      ;;
    --help|-h)
      sed -n '2,16p' "$0"
      ;;
    *)
      main
      ;;
  esac
fi

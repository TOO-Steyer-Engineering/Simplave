#!/usr/bin/env bash
# Self-hosted LiveKit: idempotenter, rollbackfähiger Infrastruktur-Abgleich.
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-/opt/easyerp}"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
SIMPLAVE_PROD_LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib"
# shellcheck source=scripts/prod/lib/domain.sh
source "${SIMPLAVE_PROD_LIB}/domain.sh"
DOMAIN="$(resolve_domain || true)"
ENV_RUNNER="${LIVEKIT_ENV_RUNNER:-$SCRIPT_DIR/lib/run-with-systemd-env.py}"
RUNTIME_RENDERER="${LIVEKIT_RUNTIME_RENDERER:-$SCRIPT_DIR/lib/render-livekit-runtime-config.py}"
NETWORK="${NETWORK:-easyerp-net}"
CONTAINER="${LIVEKIT_CONTAINER:-easyerp-livekit}"
IMAGE="${LIVEKIT_IMAGE:-livekit/livekit-server:v1.8.3}"
SOURCE_CONFIG_PATH="${LIVEKIT_SOURCE_CONFIG_PATH:-$APP_DIR/infra/livekit/livekit.yaml}"
CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-/etc/easyerp/livekit-runtime.yaml}"
WEBHOOK_URL="${LIVEKIT_WEBHOOK_URL:-https://${DOMAIN}/api/livekit/webhook}"
HTTP_PORT="${LIVEKIT_HTTP_PORT:-7880}"
TCP_PORT="${LIVEKIT_TCP_PORT:-7881}"
TURN_UDP_PORT="${LIVEKIT_TURN_UDP_PORT:-3478}"
RTC_PORT_START="${LIVEKIT_RTC_PORT_START:-50000}"
RTC_PORT_END="${LIVEKIT_RTC_PORT_END:-50050}"
SIGNALING_BIND_HOST="127.0.0.1"
HASH_LABEL="easyerp.livekit.desired_hash"

LIVEKIT_ENV_TMP=""
RUNTIME_CANDIDATE=""
CONFIG_BACKUP=""
HAD_CONFIG=0
CONFIG_BACKED_UP=0
CONFIG_INSTALLED=0
OLD_CONTAINER_EXISTED=0
OLD_CONTAINER_RUNNING=0
OLD_RENAMED=0
OLD_STOPPED=0
ROLLBACK_CONTAINER="${CONTAINER}-rollback-$$"
NEW_CREATED=0
NEW_STARTED=0
ROLLBACK_RUNNING=0
PENDING_SIGNAL_STATUS=0

log() { echo "[ensure-livekit] $*"; }
die() { echo "[ensure-livekit] FEHLER: $*" >&2; exit 1; }

need_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    die "Bitte als root ausführen."
  fi
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Befehl fehlt: $1"
}

cleanup_temporary_files() {
  local path
  for path in "$LIVEKIT_ENV_TMP" "$RUNTIME_CANDIDATE" "$CONFIG_BACKUP"; do
    if [[ -n "$path" && -f "$path" ]]; then
      rm -f "$path"
    fi
  done
  LIVEKIT_ENV_TMP=""
  RUNTIME_CANDIDATE=""
  CONFIG_BACKUP=""
}

env_get() {
  python3 "$ENV_RUNNER" --get "$ENV_FILE" "$1"
}

require_livekit_env() {
  [[ -r "$ENV_FILE" ]] || die "Env-Datei fehlt oder ist nicht lesbar: $ENV_FILE"
  [[ -f "$ENV_RUNNER" ]] || die "Gemeinsamer Env-Parser fehlt: $ENV_RUNNER"

  local key value
  for key in \
    LIVEKIT_API_KEY \
    LIVEKIT_API_SECRET \
    LIVEKIT_WS_URL \
    LIVEKIT_HEALTH_URL
  do
    if ! value="$(env_get "$key" 2>/dev/null)" || [[ -z "$value" ]]; then
      die "Env-Vertrag ungültig oder Key fehlt: $key"
    fi
  done

  local ws_url
  ws_url="$(env_get LIVEKIT_WS_URL)"
  case "$ws_url" in
    "wss://rtc.${DOMAIN}"|"wss://rtc.${DOMAIN}:443") ;;
    *) die "LIVEKIT_WS_URL muss den festen rtc-Host mit leerem Port oder 443 verwenden." ;;
  esac
  [[ "$(env_get LIVEKIT_HEALTH_URL)" == "http://127.0.0.1:7880/" ]] \
    || die "LIVEKIT_HEALTH_URL muss exakt http://127.0.0.1:7880/ sein."
}

write_livekit_env_file() {
  local api_key api_secret
  api_key="$(env_get LIVEKIT_API_KEY)"
  api_secret="$(env_get LIVEKIT_API_SECRET)"
  [[ "$api_key" != *$'\n'* && "$api_key" != *$'\r'* ]] \
    || die "LIVEKIT_API_KEY enthält unzulässige Zeilenumbrüche."
  [[ "$api_secret" != *$'\n'* && "$api_secret" != *$'\r'* ]] \
    || die "LIVEKIT_API_SECRET enthält unzulässige Zeilenumbrüche."

  LIVEKIT_ENV_TMP="$(mktemp "${TMPDIR:-/tmp}/easyerp-livekit-env.XXXXXX")"
  chmod 600 "$LIVEKIT_ENV_TMP"
  printf 'LIVEKIT_KEYS=%s: %s\n' "$api_key" "$api_secret" > "$LIVEKIT_ENV_TMP"
}

render_runtime_candidate() {
  [[ -f "$SOURCE_CONFIG_PATH" ]] \
    || die "LiveKit-Quellconfig fehlt: $SOURCE_CONFIG_PATH"
  [[ -f "$RUNTIME_RENDERER" ]] \
    || die "Runtime-Config-Renderer fehlt: $RUNTIME_RENDERER"
  mkdir -p "$(dirname "$CONFIG_PATH")"
  RUNTIME_CANDIDATE="$(mktemp "$(dirname "$CONFIG_PATH")/.livekit-runtime.candidate.XXXXXX")"
  rm -f "$RUNTIME_CANDIDATE"
  if ! python3 "$RUNTIME_RENDERER" \
    "$SOURCE_CONFIG_PATH" \
    "$RUNTIME_CANDIDATE" \
    "$(env_get LIVEKIT_API_KEY)" \
    "$WEBHOOK_URL"; then
    die "LiveKit-Runtime-Config konnte nicht sicher gerendert werden."
  fi
  [[ "$(stat -c '%a' "$RUNTIME_CANDIDATE" 2>/dev/null || stat -f '%Lp' "$RUNTIME_CANDIDATE")" == "600" ]] \
    || die "LiveKit-Runtime-Config hat nicht mode 600."
}

file_hash() {
  sha256sum "$1" | awk '{print $1}'
}

local_image_id() {
  docker image inspect -f '{{.Id}}' "$IMAGE"
}

desired_hash() {
  local runtime_hash image_id api_key api_secret
  runtime_hash="$(file_hash "$RUNTIME_CANDIDATE")"
  image_id="$(local_image_id)"
  api_key="$(env_get LIVEKIT_API_KEY)"
  api_secret="$(env_get LIVEKIT_API_SECRET)"
  printf '%s\0%s\0%s\0%s\0%s\0%s' \
    "$IMAGE" \
    "$image_id" \
    "$runtime_hash" \
    "$api_key" \
    "$WEBHOOK_URL" \
    "$api_secret" \
    | sha256sum \
    | awk '{print $1}'
}

container_exists_named() {
  docker inspect "$1" >/dev/null 2>&1
}

container_running_named() {
  docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null | grep -qx true
}

container_image() {
  docker inspect -f '{{.Config.Image}}' "$CONTAINER" 2>/dev/null || true
}

container_hash_label() {
  docker inspect -f "{{index .Config.Labels \"${HASH_LABEL}\"}}" "$CONTAINER" 2>/dev/null || true
}

ensure_network() {
  docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK"
}

livekit_ready_http_code() {
  local code="$1"
  [[ "$code" != "000" ]] || return 1
  [[ "$code" =~ ^2 ]] && return 0
  case "$code" in
    401|404) return 0 ;;
  esac
  return 1
}

wait_livekit() {
  local i code
  for i in $(seq 1 60); do
    check_pending_signal
    code="$(
      curl -sS -o /dev/null --max-time 2 -w '%{http_code}' \
        "http://${SIGNALING_BIND_HOST}:${HTTP_PORT}/" 2>/dev/null \
        || echo "000"
    )"
    if livekit_ready_http_code "$code"; then
      check_pending_signal
      log "LiveKit bereit (HTTP ${code}) nach ${i}s"
      return 0
    fi
    sleep 1
  done
  return 1
}

print_container_diagnostics() {
  local name="$1"
  local raw status exit_code
  raw="$(docker inspect -f '{{.State.Status}} {{.State.ExitCode}}' "$name" 2>/dev/null || true)"
  status="$(awk '{print $1}' <<<"$raw" | tr -cd 'A-Za-z_-')"
  exit_code="$(awk '{print $2}' <<<"$raw" | tr -cd '0-9')"
  [[ -n "$status" ]] || status="unknown"
  [[ -n "$exit_code" ]] || exit_code="unknown"
  echo "[ensure-livekit] Diagnose: Status=${status} ExitCode=${exit_code}" >&2
}

backup_current_config() {
  if [[ -f "$CONFIG_PATH" ]]; then
    HAD_CONFIG=1
    CONFIG_BACKUP="$(mktemp "${TMPDIR:-/tmp}/easyerp-livekit-config-backup.XXXXXX")"
    cp -p "$CONFIG_PATH" "$CONFIG_BACKUP"
  fi
  CONFIG_BACKED_UP=1
}

install_runtime_candidate() {
  chmod 600 "$RUNTIME_CANDIDATE"
  mv -f "$RUNTIME_CANDIDATE" "$CONFIG_PATH"
  RUNTIME_CANDIDATE=""
  chmod 600 "$CONFIG_PATH"
}

create_new_container() {
  local desired="$1"
  write_livekit_env_file
  docker create \
    --name "$CONTAINER" \
    --network "$NETWORK" \
    --restart unless-stopped \
    --label "${HASH_LABEL}=${desired}" \
    --env-file "$LIVEKIT_ENV_TMP" \
    -p "${SIGNALING_BIND_HOST}:${HTTP_PORT}:${HTTP_PORT}" \
    -p "${TCP_PORT}:${TCP_PORT}/tcp" \
    -p "${TURN_UDP_PORT}:${TURN_UDP_PORT}/udp" \
    -p "${RTC_PORT_START}-${RTC_PORT_END}:${RTC_PORT_START}-${RTC_PORT_END}/udp" \
    -v "${CONFIG_PATH}:/etc/livekit.yaml:ro" \
    "$IMAGE" \
    --config /etc/livekit.yaml
  rm -f "$LIVEKIT_ENV_TMP"
  LIVEKIT_ENV_TMP=""
}

start_created_container() {
  docker start "$CONTAINER"
}

restore_previous_config() {
  [[ "$CONFIG_INSTALLED" == "1" ]] || return 0
  [[ "$CONFIG_BACKED_UP" == "1" ]] \
    || return 1

  if [[ "$HAD_CONFIG" == "1" && -f "$CONFIG_BACKUP" ]]; then
    local restore_candidate
    restore_candidate="$(mktemp "$(dirname "$CONFIG_PATH")/.livekit-runtime.restore.XXXXXX")"
    if ! cp -p "$CONFIG_BACKUP" "$restore_candidate"; then
      rm -f "$restore_candidate"
      return 1
    fi
    chmod 600 "$restore_candidate"
    if ! mv -f "$restore_candidate" "$CONFIG_PATH"; then
      rm -f "$restore_candidate"
      return 1
    fi
  else
    rm -f "$CONFIG_PATH"
  fi
  CONFIG_INSTALLED=0
}

rollback_required() {
  [[ "$CONFIG_INSTALLED" == "1" ]] \
    || [[ "$OLD_RENAMED" == "1" ]] \
    || [[ "$OLD_STOPPED" == "1" ]] \
    || [[ "$NEW_CREATED" == "1" ]] \
    || [[ "$NEW_STARTED" == "1" ]]
}

rollback_transaction() {
  [[ "$ROLLBACK_RUNNING" == "0" ]] || return 1
  ROLLBACK_RUNNING=1
  log "Neuer LiveKit-Stand fehlgeschlagen — stelle vorherigen Stand wieder her."

  if [[ "$NEW_CREATED" == "1" ]]; then
    docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
    NEW_CREATED=0
    NEW_STARTED=0
  fi
  if ! restore_previous_config; then
    echo "[ensure-livekit] FEHLER: Vorherige Runtime-Config konnte nicht atomar wiederhergestellt werden." >&2
    return 1
  fi

  if [[ "$OLD_RENAMED" == "1" ]] \
    && container_exists_named "$ROLLBACK_CONTAINER"; then
    if ! docker rename "$ROLLBACK_CONTAINER" "$CONTAINER" >/dev/null; then
      echo "[ensure-livekit] FEHLER: Rollback-Container konnte nicht zurückbenannt werden." >&2
      return 1
    fi
    OLD_RENAMED=0
    if [[ "$OLD_STOPPED" == "1" && "$OLD_CONTAINER_RUNNING" == "1" ]]; then
      if ! docker start "$CONTAINER" >/dev/null; then
        echo "[ensure-livekit] FEHLER: Vorheriger Container konnte nicht gestartet werden." >&2
        return 1
      fi
      OLD_STOPPED=0
    fi
    if [[ "$OLD_CONTAINER_RUNNING" == "1" ]]; then
      if ! wait_livekit; then
        print_container_diagnostics "$CONTAINER"
        echo "[ensure-livekit] FEHLER: Vorheriger Container ist nach Rollback nicht bereit." >&2
        return 1
      fi
    fi
  fi

  log "Vorheriger LiveKit-Stand wurde wiederhergestellt."
  return 0
}

capture_signal() {
  PENDING_SIGNAL_STATUS="$1"
}

check_pending_signal() {
  if [[ "$PENDING_SIGNAL_STATUS" != "0" ]]; then
    local status="$PENDING_SIGNAL_STATUS"
    PENDING_SIGNAL_STATUS=0
    exit "$status"
  fi
}

handle_exit() {
  local status="$1"
  trap - EXIT INT TERM
  if [[ "$PENDING_SIGNAL_STATUS" != "0" && "$status" == "0" ]]; then
    status="$PENDING_SIGNAL_STATUS"
  fi
  if rollback_required; then
    rollback_transaction || status=1
  fi
  cleanup_temporary_files
  exit "$status"
}

trap 'handle_exit $?' EXIT
trap 'capture_signal 130' INT
trap 'capture_signal 143' TERM

main() {
  need_root
  require_cmd docker
  require_cmd python3
  require_cmd curl
  require_cmd sha256sum
  require_cmd awk
  require_cmd stat

  require_livekit_env
  render_runtime_candidate
  ensure_network

  log "Image ziehen: $IMAGE"
  docker pull "$IMAGE" >/dev/null

  local target_hash
  target_hash="$(desired_hash)"
  if container_running_named "$CONTAINER" \
    && [[ "$(container_image)" == "$IMAGE" ]] \
    && [[ "$(container_hash_label)" == "$target_hash" ]]; then
    rm -f "$RUNTIME_CANDIDATE"
    RUNTIME_CANDIDATE=""
    chmod 600 "$CONFIG_PATH"
    wait_livekit || die "Unveränderter LiveKit-Container ist nicht bereit."
    log "Container $CONTAINER unverändert — überspringe Recreate."
    return 0
  fi

  backup_current_config
  if container_exists_named "$CONTAINER"; then
    OLD_CONTAINER_EXISTED=1
    if container_running_named "$CONTAINER"; then
      OLD_CONTAINER_RUNNING=1
    fi
  fi
  check_pending_signal

  if [[ "$OLD_CONTAINER_EXISTED" == "1" ]]; then
    docker rename "$CONTAINER" "$ROLLBACK_CONTAINER"
    OLD_RENAMED=1
    check_pending_signal
    if [[ "$OLD_CONTAINER_RUNNING" == "1" ]]; then
      docker stop "$ROLLBACK_CONTAINER" >/dev/null
      OLD_STOPPED=1
      check_pending_signal
    fi
  fi

  install_runtime_candidate
  CONFIG_INSTALLED=1
  check_pending_signal

  if ! create_new_container "$target_hash" >/dev/null; then
    if container_exists_named "$CONTAINER"; then
      NEW_CREATED=1
    fi
    print_container_diagnostics "$CONTAINER"
    die "Neuer LiveKit-Container konnte nicht erstellt werden."
  fi
  NEW_CREATED=1
  check_pending_signal

  if ! start_created_container >/dev/null; then
    if container_running_named "$CONTAINER"; then
      NEW_STARTED=1
    fi
    print_container_diagnostics "$CONTAINER"
    die "Neuer LiveKit-Container konnte nicht gestartet werden."
  fi
  NEW_STARTED=1
  check_pending_signal

  if ! wait_livekit; then
    print_container_diagnostics "$CONTAINER"
    die "Neuer LiveKit-Container ist nicht bereit."
  fi

  if [[ "$OLD_RENAMED" == "1" ]]; then
    docker rm -f "$ROLLBACK_CONTAINER" >/dev/null 2>&1 \
      || log "WARN: Gestoppter Rollback-Container konnte nicht entfernt werden."
  fi
  CONFIG_INSTALLED=0
  OLD_RENAMED=0
  OLD_STOPPED=0
  NEW_CREATED=0
  NEW_STARTED=0
  rm -f "$CONFIG_BACKUP"
  CONFIG_BACKUP=""
  CONFIG_BACKED_UP=0
  log "fertig — Signaling ${SIGNALING_BIND_HOST}:${HTTP_PORT}, TURN UDP ${TURN_UDP_PORT}"
}

main "$@"

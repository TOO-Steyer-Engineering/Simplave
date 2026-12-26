#!/usr/bin/env bash
# Mail-Dienst und -Worker (services/mail-service) nach einem Deploy aktuell halten.
# Baut das Image nur neu, wenn sich der Quellcode geändert hat (Hash als Image-Label), und
# ersetzt dann beide Container mit unveränderter Konfiguration. Ohne installierten Mail-Dienst
# (Container fehlen) passiert nichts; den legt die App beim ersten Postfach selbst an.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/easyerp}"
SRC_DIR="${APP_DIR}/services/mail-service"
IMAGE="${MAIL_SERVICE_IMAGE:-easyerp/mail-service:local}"
SERVICE="${MAIL_SERVICE_CONTAINER:-easyerp-mail-service}"
WORKER="${MAIL_WORKER_CONTAINER:-easyerp-mail-worker}"
LABEL="easyerp.mail.src_hash"
RECREATE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/recreate-docker-container.py"

log() { echo "[ensure-mail-service] $*"; }

command -v docker >/dev/null 2>&1 || { log "kein Docker – übersprungen"; exit 0; }
[[ -d "$SRC_DIR/src" ]] || { log "kein Quellcode unter $SRC_DIR – übersprungen"; exit 0; }
if ! docker inspect "$WORKER" >/dev/null 2>&1 || ! docker inspect "$SERVICE" >/dev/null 2>&1; then
  log "Mail-Dienst nicht installiert – übersprungen"
  exit 0
fi

hash="$(cd "$SRC_DIR" && find src package.json package-lock.json tsconfig.json Dockerfile -type f -print0 2>/dev/null \
  | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-16)"
image_hash="$(docker image inspect "$IMAGE" --format "{{ index .Config.Labels \"${LABEL}\" }}" 2>/dev/null || true)"
image_id="$(docker image inspect "$IMAGE" --format '{{.Id}}' 2>/dev/null || true)"

if [[ "$image_hash" != "$hash" ]]; then
  log "Quellcode geändert (${image_hash:-ohne Label} → ${hash}) – baue ${IMAGE} …"
  docker build --label "${LABEL}=${hash}" -t "$IMAGE" "$SRC_DIR" >/dev/null
  image_id="$(docker image inspect "$IMAGE" --format '{{.Id}}')"
fi

service_port="$(docker inspect "$SERVICE" --format '{{range $p, $b := .HostConfig.PortBindings}}{{(index $b 0).HostPort}}{{end}}' 2>/dev/null || true)"
for container in "$WORKER" "$SERVICE"; do
  current="$(docker inspect "$container" --format '{{.Image}}')"
  if [[ "$current" == "$image_id" ]]; then
    log "${container} ist aktuell"
    continue
  fi
  if [[ "$container" == "$SERVICE" && -n "$service_port" ]]; then
    python3 "$RECREATE" "$container" "$IMAGE" --health-url "http://127.0.0.1:${service_port}/health"
  else
    python3 "$RECREATE" "$container" "$IMAGE"
  fi
done
log "fertig"

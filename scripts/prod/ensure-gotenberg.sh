#!/usr/bin/env bash
# Gotenberg (Chrome ohne Bildschirm) für Beleg-PDFs: druckt das Briefpapier-HTML genau wie die Vorschau.
# Idempotent: läuft der Container mit dem gewünschten Image, passiert nichts.
# Die App spricht ihn über GOTENBERG_URL an (Standard http://127.0.0.1:3010); fehlt er,
# erzeugt sie PDFs weiter mit dem eingebauten Renderer.
set -euo pipefail

IMAGE="${GOTENBERG_IMAGE:-gotenberg/gotenberg:8.21.1}"
CONTAINER="${GOTENBERG_CONTAINER:-easyerp-gotenberg}"
NETWORK="${NETWORK:-easyerp-net}"
PORT="${GOTENBERG_PORT:-3010}"
MEMORY="${GOTENBERG_MEMORY:-1g}"

log() { echo "[ensure-gotenberg] $*"; }

command -v docker >/dev/null 2>&1 || { log "kein Docker – übersprungen"; exit 0; }

current="$(docker inspect "$CONTAINER" --format '{{.Config.Image}} {{.State.Running}}' 2>/dev/null || true)"
if [[ "$current" == "$IMAGE true" ]] && curl -fsS -o /dev/null --max-time 5 "http://127.0.0.1:${PORT}/health"; then
  log "läuft (${IMAGE})"
  exit 0
fi

docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null
log "lade ${IMAGE} …"
docker pull "$IMAGE" >/dev/null

backup=""
if docker inspect "$CONTAINER" >/dev/null 2>&1; then
  backup="${CONTAINER}-old-$(date +%s)"
  docker rename "$CONTAINER" "$backup"
  docker stop "$backup" >/dev/null 2>&1 || true
fi

docker run -d --name "$CONTAINER" \
  --network "$NETWORK" \
  --restart unless-stopped \
  --memory "$MEMORY" \
  -p "127.0.0.1:${PORT}:3000" \
  "$IMAGE" \
  gotenberg --api-timeout=60s --chromium-auto-start --libreoffice-disable-routes >/dev/null

for _ in $(seq 1 60); do
  if curl -fs -o /dev/null --max-time 3 "http://127.0.0.1:${PORT}/health"; then
    [[ -n "$backup" ]] && docker rm -f "$backup" >/dev/null 2>&1 || true
    log "bereit auf 127.0.0.1:${PORT}"
    exit 0
  fi
  sleep 2
done

log "startet nicht – alter Stand bleibt"
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
if [[ -n "$backup" ]]; then
  docker rename "$backup" "$CONTAINER"
  docker start "$CONTAINER" >/dev/null 2>&1 || true
fi
exit 1

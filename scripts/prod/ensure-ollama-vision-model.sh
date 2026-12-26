#!/usr/bin/env bash
# Zieht das Standard-Vision-Modell in den verwalteten Ollama-Container (Belegscan-KI).
set -euo pipefail

OLLAMA_CONTAINER="${OLLAMA_CONTAINER:-ai}"
VISION_MODEL="${VISION_MODEL:-qwen2.5vl}"

log() { echo "[easyerp-ai] $*"; }
ok()  { echo "[easyerp-ai] ✔ $*"; }

if ! command -v docker >/dev/null 2>&1; then
  log "Docker fehlt — Vision-Modell übersprungen."
  exit 0
fi

if ! docker ps --format '{{.Names}}' | grep -qx "$OLLAMA_CONTAINER"; then
  log "Container ${OLLAMA_CONTAINER} läuft nicht — Vision-Modell übersprungen."
  exit 0
fi

if docker exec "$OLLAMA_CONTAINER" ollama list 2>/dev/null | awk '{print $1}' | grep -qx "$VISION_MODEL"; then
  ok "Vision-Modell $VISION_MODEL bereits vorhanden"
  exit 0
fi

log "Lade Vision-Modell $VISION_MODEL …"
docker exec "$OLLAMA_CONTAINER" ollama pull "$VISION_MODEL"
ok "Vision-Modell $VISION_MODEL bereit"

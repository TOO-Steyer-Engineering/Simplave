#!/usr/bin/env bash
# Zieht das Standard-Doc-VLM (glm-ocr, ~2.2 GB) für OCR-Fallback bei schwierigen Belegfotos.
set -euo pipefail

OLLAMA_CONTAINER="${OLLAMA_CONTAINER:-ai}"
DOC_VLM_MODEL="${DOC_VLM_MODEL:-glm-ocr}"

log() { echo "[easyerp-doc-vlm] $*"; }
ok()  { echo "[easyerp-doc-vlm] ✔ $*"; }

if ! command -v docker >/dev/null 2>&1; then
  log "Docker fehlt — Doc-VLM übersprungen."
  exit 0
fi

if ! docker ps --format '{{.Names}}' | grep -qx "$OLLAMA_CONTAINER"; then
  log "Container ${OLLAMA_CONTAINER} läuft nicht — Doc-VLM übersprungen."
  exit 0
fi

if docker exec "$OLLAMA_CONTAINER" ollama list 2>/dev/null | awk '{print $1}' | grep -qx "$DOC_VLM_MODEL"; then
  ok "Doc-VLM $DOC_VLM_MODEL bereits vorhanden"
  exit 0
fi

log "Lade Doc-VLM $DOC_VLM_MODEL …"
docker exec "$OLLAMA_CONTAINER" ollama pull "$DOC_VLM_MODEL"
ok "Doc-VLM $DOC_VLM_MODEL bereit"

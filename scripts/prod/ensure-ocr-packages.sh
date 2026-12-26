#!/usr/bin/env bash
# Idempotent: Tesseract + Poppler für Belegscan-OCR und Atlas-Dokumentauslese.
set -euo pipefail

log() { echo "[easyerp-ocr] $*"; }
ok()  { echo "[easyerp-ocr] ✔ $*"; }

if [[ "$(id -u)" -ne 0 ]]; then
  echo "[easyerp-ocr] FEHLER: als root ausführen." >&2
  exit 1
fi

if ! command -v apt-get >/dev/null 2>&1; then
  log "apt-get nicht verfügbar — Pakete manuell installieren (tesseract-ocr, tesseract-ocr-deu, poppler-utils)."
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
if command -v tesseract >/dev/null 2>&1 && command -v pdftoppm >/dev/null 2>&1; then
  ok "Tesseract $(tesseract --version 2>&1 | head -1) + Poppler bereit"
  exit 0
fi
apt-get update -qq
apt-get install -y -qq tesseract-ocr tesseract-ocr-deu poppler-utils >/dev/null

if command -v tesseract >/dev/null 2>&1 && command -v pdftoppm >/dev/null 2>&1; then
  ok "Tesseract $(tesseract --version 2>&1 | head -1) + Poppler bereit"
else
  echo "[easyerp-ocr] FEHLER: Installation unvollständig." >&2
  exit 1
fi

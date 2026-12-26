#!/usr/bin/env bash
# Startet LibreTranslate nur auf Loopback. Mail-Übersetzung, kein öffentlicher Port.
set -euo pipefail
NAME="${LIBRETRANSLATE_CONTAINER:-easyerp-translate}"
IMAGE="${LIBRETRANSLATE_IMAGE:-libretranslate/libretranslate:latest}"
PORT="${LIBRETRANSLATE_PORT:-5000}"
NET="${EASYERP_DOCKER_NETWORK:-easyerp-net}"
VOLUME="${LIBRETRANSLATE_VOLUME:-easyerp-libretranslate}"
LOAD_ONLY="${LT_LOAD_ONLY:-en,de,ru,fr,it,es,nl,pl}"
BIND="${EASYERP_STACK_BIND_HOST:-127.0.0.1}"

docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET"
docker pull "$IMAGE"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --restart unless-stopped \
  --network "$NET" \
  -p "${BIND}:${PORT}:5000" \
  -v "${VOLUME}:/home/libretranslate/.local" \
  -e "LT_LOAD_ONLY=${LOAD_ONLY}" \
  -e "LT_CHAR_LIMIT=40000" \
  -e "LT_THREADS=4" \
  -e "OMP_NUM_THREADS=4" \
  -e "LT_UPDATE_MODELS=false" \
  "$IMAGE"

echo "waiting for LibreTranslate on ${BIND}:${PORT} …"
for i in $(seq 1 180); do
  if curl -fsS --max-time 2 "http://${BIND}:${PORT}/languages" >/dev/null; then
    echo "LibreTranslate ready after ${i}s"
    curl -fsS --max-time 30 -H 'content-type: application/json' \
      -d '{"q":["Hello"],"source":"en","target":"de","format":"text"}' \
      "http://${BIND}:${PORT}/translate"
    echo
    exit 0
  fi
  sleep 2
done
echo "LibreTranslate did not become ready" >&2
docker logs "$NAME" | tail -40 >&2
exit 1

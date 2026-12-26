#!/usr/bin/env bash
# Anmelde-Dienst (GoTrue): Sitzungsdauer an die App-Regel angleichen.
# GoTrue beendet Sitzungen selbst nach SESSIONS_INACTIVITY_TIMEOUT ohne Nutzung bzw. spätestens
# nach SESSIONS_TIMEBOX – unabhängig von der Einstellung in der App. Der Container wird nur beim
# Einrichten erstellt; dieses Skript gleicht die zwei Werte bei jedem Deploy ab und erstellt ihn
# sonst mit sonst identischer Konfiguration neu. Sitzungen liegen in der Datenbank und bleiben erhalten.
# Idempotent: stimmen die Werte, passiert nichts.
set -euo pipefail

CONTAINER="${GOTRUE_CONTAINER:-easyerp-gotrue}"
WANT_INACTIVITY="${GOTRUE_SESSIONS_INACTIVITY_TIMEOUT:-72h}"
WANT_TIMEBOX="${GOTRUE_SESSIONS_TIMEBOX:-720h}"

log() { echo "[ensure-gotrue-sessions] $*"; }

command -v docker >/dev/null 2>&1 || { log "kein Docker – übersprungen"; exit 0; }
command -v python3 >/dev/null 2>&1 || { log "kein python3 – übersprungen"; exit 0; }
if ! docker inspect "$CONTAINER" >/dev/null 2>&1; then
  log "Container ${CONTAINER} nicht gefunden – übersprungen"
  exit 0
fi

workdir="$(mktemp -d)"
chmod 700 "$workdir"
trap 'rm -rf "$workdir"' EXIT

docker inspect "$CONTAINER" >"${workdir}/inspect.json"

# Schreibt env-Datei (0600) und die übrigen run-Argumente; Ausgabe "same" oder "change".
status="$(python3 -I - "${workdir}" "$WANT_INACTIVITY" "$WANT_TIMEBOX" <<'PY'
import json, os, shlex, sys
workdir, want_inactivity, want_timebox = sys.argv[1], sys.argv[2], sys.argv[3]
info = json.load(open(os.path.join(workdir, "inspect.json")))[0]
env = info["Config"].get("Env") or []
wanted = {
    "GOTRUE_SESSIONS_INACTIVITY_TIMEOUT": want_inactivity,
    "GOTRUE_SESSIONS_TIMEBOX": want_timebox,
}
current = dict(e.split("=", 1) for e in env if "=" in e)
if all(current.get(k) == v for k, v in wanted.items()):
    print("same")
    sys.exit(0)
out = [e for e in env if e.split("=", 1)[0] not in wanted]
out += [f"{k}={v}" for k, v in wanted.items()]
path = os.path.join(workdir, "gotrue.env")
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as fh:
    for line in out:
        if "\n" in line:
            raise SystemExit("Mehrzeilige Umgebungsvariable – Abbruch")
        fh.write(line + "\n")
args = ["--name", info["Name"].lstrip("/")]
networks = list((info.get("NetworkSettings") or {}).get("Networks") or {})
net = (info.get("HostConfig") or {}).get("NetworkMode") or ""
if networks:
    args += ["--network", networks[0]]
elif net and net != "default":
    args += ["--network", net]
restart = ((info.get("HostConfig") or {}).get("RestartPolicy") or {}).get("Name") or "unless-stopped"
args += ["--restart", restart]
health_port = ""
for container_port, bindings in ((info.get("HostConfig") or {}).get("PortBindings") or {}).items():
    for b in bindings or []:
        host_ip = b.get("HostIp") or ""
        host_port = b.get("HostPort") or ""
        spec = f"{host_ip}:{host_port}:{container_port}" if host_ip else f"{host_port}:{container_port}"
        args += ["-p", spec]
        if not health_port and host_port:
            health_port = host_port
args += [info["Config"]["Image"]]
with open(os.path.join(workdir, "args"), "w") as fh:
    fh.write(" ".join(shlex.quote(a) for a in args))
with open(os.path.join(workdir, "health_port"), "w") as fh:
    fh.write(health_port)
print("change")
PY
)"

if [[ "$status" == "same" ]]; then
  log "Sitzungsdauer passt (${WANT_INACTIVITY} ohne Nutzung, max. ${WANT_TIMEBOX})"
  exit 0
fi

log "setze Sitzungsdauer auf ${WANT_INACTIVITY} ohne Nutzung, max. ${WANT_TIMEBOX} – erstelle ${CONTAINER} neu"
health_port="$(cat "${workdir}/health_port")"
backup="${CONTAINER}-old-$(date +%s)"
docker rename "$CONTAINER" "$backup"
docker stop "$backup" >/dev/null 2>&1 || true

# shellcheck disable=SC2046
if eval docker run -d --env-file "${workdir}/gotrue.env" $(cat "${workdir}/args") >/dev/null; then
  for _ in $(seq 1 45); do
    if [[ -z "$health_port" ]] || curl -fsS -o /dev/null --max-time 3 "http://127.0.0.1:${health_port}/health"; then
      if [[ -n "$health_port" ]] || [[ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null)" == "true" ]]; then
        docker rm -f "$backup" >/dev/null 2>&1 || true
        log "bereit"
        exit 0
      fi
    fi
    sleep 2
  done
fi

log "startet nicht – alter Stand bleibt"
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker rename "$backup" "$CONTAINER"
docker start "$CONTAINER" >/dev/null 2>&1 || true
exit 1

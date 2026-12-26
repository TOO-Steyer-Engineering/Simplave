#!/usr/bin/env bash
# Dateiablage auf einem Host-systemd-Server sichtbar machen.
#
# Die App lauscht auf 127.0.0.1:3500, oCIS nur im Docker-Netz. Deshalb
# veröffentlicht dieser Lauf Port 9200 ausschließlich auf Loopback und
# schreibt externalUrl=http://127.0.0.1:9200. oCIS selbst behält
# OCIS_URL=http://easyerp-ocis:9200.
#
# Idempotent. Stoppt weder Postgres noch die App-Datenbank.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/easyerp}"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
CONFIG_PATH="${CONFIG_PATH:-$APP_DIR/data/runtime-config.json}"
OCIS_NAME="${OCIS_NAME:-easyerp-ocis}"
OCIS_IMAGE="${OCIS_IMAGE:-owncloud/ocis:8.2.0}"
POSTGREST_NAME="${POSTGREST_NAME:-easyerp-postgrest}"
NETWORK="${NETWORK:-easyerp-net}"

log() { echo "[ensure-files] $*"; }
die() { echo "[ensure-files] FEHLER: $*" >&2; exit 1; }

need_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    die "Bitte als root ausführen."
  fi
}

issuer_url() {
  if [[ -n "${EASYERP_PUBLIC_APP_URL:-}" ]]; then
    echo "${EASYERP_PUBLIC_APP_URL%/}"
    return
  fi
  if [[ -f "$ENV_FILE" ]]; then
    # shellcheck disable=SC1090
    set -a
    # Werte mit Leerzeichen nicht auswerten — nur die eine Zeile lesen.
    local raw
    raw="$(grep -E '^EASYERP_PUBLIC_APP_URL=' "$ENV_FILE" | tail -n1 || true)"
    if [[ -z "$raw" ]]; then
      raw="$(grep -E '^EASYERP_APP_URL=' "$ENV_FILE" | tail -n1 || true)"
    fi
    set +a
    local value="${raw#*=}"
    value="${value%\"}"
    value="${value#\"}"
    value="${value%/}"
    if [[ -n "$value" ]]; then
      echo "$value"
      return
    fi
  fi
  local domain
  domain="$(DOMAIN="${DOMAIN:-}" ENV_FILE="$ENV_FILE" bash -c 'source "$1"; resolve_domain' _ "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/domain.sh" || true)"
  [[ -n "$domain" ]] || { echo "Domain unbekannt (DOMAIN oder EASYERP_PUBLIC_APP_URL)" >&2; exit 1; }
  echo "https://${domain}"
}

write_files_config() {
  local issuer="$1"
  python3 - "$CONFIG_PATH" "$issuer" <<'PY'
import json, os, subprocess, sys

path, issuer = sys.argv[1], sys.argv[2]
os.makedirs(os.path.dirname(path), exist_ok=True)
try:
    with open(path, encoding="utf-8") as fh:
        cfg = json.load(fh)
except FileNotFoundError:
    cfg = {}
if not isinstance(cfg, dict):
    raise SystemExit("runtime-config.json ist kein Objekt")

files = cfg.get("files") if isinstance(cfg.get("files"), dict) else {}
has_key = bool(files.get("signingKeyPrivatePem") and files.get("signingKeyPublicPem") and files.get("signingKeyId"))
if not has_key:
    script = r"""
const { generateKeyPairSync, randomUUID } = require("crypto");
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
process.stdout.write(JSON.stringify({
  privateKeyPem: privateKey,
  publicKeyPem: publicKey,
  kid: randomUUID(),
}));
"""
    raw = subprocess.check_output(["node", "-e", script], text=True)
    key = json.loads(raw)
    files["signingKeyPrivatePem"] = key["privateKeyPem"]
    files["signingKeyPublicPem"] = key["publicKeyPem"]
    files["signingKeyId"] = key["kid"]

files["enabled"] = True
files["containerName"] = "easyerp-ocis"
files["imageTag"] = "owncloud/ocis:8.2.0"
files["externalUrl"] = "http://127.0.0.1:9200"
files["issuerUrl"] = issuer
files["audience"] = files.get("audience") or "web"
cfg["files"] = files

tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(cfg, fh, indent=2, ensure_ascii=False)
    fh.write("\n")
os.replace(tmp, path)
os.chmod(path, 0o600)
print("ok")
PY
  if id easyerp >/dev/null 2>&1; then
    chown easyerp:easyerp "$CONFIG_PATH"
  fi
}

recreate_postgrest_with_files() {
  python3 - "$POSTGREST_NAME" "$NETWORK" <<'PY'
import json, subprocess, sys

name, network = sys.argv[1], sys.argv[2]
info = json.loads(subprocess.check_output(["docker", "inspect", name], text=True))[0]
env = list(info["Config"]["Env"])
image = info["Config"]["Image"]
bindings = info["HostConfig"].get("PortBindings") or {}
publish = []
for container_port, hosts in bindings.items():
    for host in hosts or []:
        hip = host.get("HostIp") or "127.0.0.1"
        hport = host.get("HostPort")
        if not hport:
            continue
        publish.extend(["-p", f"{hip}:{hport}:{container_port}"])

new_env = []
updated = False
for item in env:
    if item.startswith("PGRST_DB_SCHEMAS="):
        value = item.split("=", 1)[1]
        parts = [p for p in value.split(",") if p]
        if "files" not in parts:
            parts.append("files")
            updated = True
        item = "PGRST_DB_SCHEMAS=" + ",".join(parts)
    new_env.append(item)

if not updated:
    print("unchanged")
    raise SystemExit(0)

subprocess.check_call(["docker", "rm", "-f", name])
cmd = [
    "docker", "run", "-d",
    "--name", name,
    "--network", network,
    "--restart", "unless-stopped",
    *publish,
]
for item in new_env:
    cmd.extend(["-e", item])
cmd.append(image)
subprocess.check_call(cmd)
print("recreated")
PY
}

start_ocis() {
  local issuer="$1"
  local host
  host="$(python3 -c "from urllib.parse import urlparse; print(urlparse('$issuer').hostname or '')")"
  docker volume create "${OCIS_NAME}-config" >/dev/null
  docker volume create "${OCIS_NAME}-data" >/dev/null

  if ! docker run --rm -v "${OCIS_NAME}-config:/etc/ocis" "$OCIS_IMAGE" init --insecure true; then
    log "ocis init: Volume war bereits initialisiert oder Init hat gewarnt — weiter."
  fi

  if docker inspect "$OCIS_NAME" >/dev/null 2>&1; then
    docker rm -f "$OCIS_NAME" >/dev/null
  fi

  local extra_host=()
  if [[ -n "$host" && "$host" != "localhost" && "$host" != "127.0.0.1" ]]; then
    extra_host=(--add-host="${host}:host-gateway")
  fi

  docker run -d \
    --name "$OCIS_NAME" \
    --network "$NETWORK" \
    --restart unless-stopped \
    --add-host=host.docker.internal:host-gateway \
    "${extra_host[@]}" \
    -p 127.0.0.1:9200:9200 \
    -e OCIS_URL=http://easyerp-ocis:9200 \
    -e "OCIS_OIDC_ISSUER=${issuer}" \
    -e OCIS_EXCLUDE_RUN_SERVICES=idp,web \
    -e PROXY_OIDC_REWRITE_WELLKNOWN=true \
    -e PROXY_TLS=false \
    -e PROXY_FORCE_STRICT_TRANSPORT_SECURITY=true \
    -e PROXY_OIDC_ACCESS_TOKEN_VERIFY_METHOD=jwt \
    -e PROXY_OIDC_SKIP_USER_INFO=false \
    -e PROXY_AUTOPROVISION_ACCOUNTS=true \
    -e PROXY_USER_OIDC_CLAIM=sub \
    -e PROXY_USER_CS3_CLAIM=username \
    -e PROXY_AUTOPROVISION_CLAIM_USERNAME=sub \
    -e PROXY_AUTOPROVISION_CLAIM_EMAIL=email \
    -e PROXY_AUTOPROVISION_CLAIM_DISPLAYNAME=name \
    -e GRAPH_USERNAME_MATCH=none \
    -e GRAPH_ASSIGN_DEFAULT_USER_ROLE=false \
    -e PROXY_ROLE_ASSIGNMENT_DRIVER=oidc \
    -e PROXY_ROLE_ASSIGNMENT_OIDC_CLAIM=roles \
    -e OCIS_INSECURE=true \
    -v "${OCIS_NAME}-config:/etc/ocis" \
    -v "${OCIS_NAME}-data:/var/lib/ocis" \
    "$OCIS_IMAGE"
}

wait_ocis() {
  local i
  for i in $(seq 1 90); do
    if curl -fsS -o /dev/null --max-time 2 http://127.0.0.1:9200/status.php 2>/dev/null; then
      return 0
    fi
    if curl -fsS -o /dev/null --max-time 2 -w "" http://127.0.0.1:9200/ 2>/dev/null; then
      return 0
    fi
    # 401/404 bedeutet: Proxy antwortet.
    local code
    code="$(curl -sS -o /dev/null --max-time 2 -w '%{http_code}' http://127.0.0.1:9200/graph/v1.0/me || true)"
    if [[ "$code" =~ ^(200|401|403|404)$ ]]; then
      return 0
    fi
    sleep 2
  done
  docker logs --tail 80 "$OCIS_NAME" || true
  die "oCIS hat auf 127.0.0.1:9200 nicht geantwortet."
}

enable_module() {
  docker exec easyerp-postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
    -c "update public.tenant_settings set files_module_enabled = true where files_module_enabled is distinct from true;"
}

need_root
command -v docker >/dev/null || die "docker fehlt"
command -v python3 >/dev/null || die "python3 fehlt"
command -v node >/dev/null || die "node fehlt"
docker inspect "$POSTGREST_NAME" >/dev/null || die "Container $POSTGREST_NAME fehlt"
docker inspect easyerp-postgres >/dev/null || die "Container easyerp-postgres fehlt"

ISSUER="$(issuer_url)"
log "Issuer: $ISSUER"
log "Image: $OCIS_IMAGE"

log "oCIS-Image ziehen …"
docker pull "$OCIS_IMAGE"

log "runtime-config files-Block schreiben …"
write_files_config "$ISSUER"

log "PostgREST um Schema files ergänzen …"
recreate_postgrest_with_files

log "oCIS starten (Loopback 127.0.0.1:9200) …"
start_ocis "$ISSUER"
wait_ocis

log "Modulschalter aktivieren …"
enable_module

if systemctl is-enabled easyerp >/dev/null 2>&1 || systemctl is-active easyerp >/dev/null 2>&1; then
  log "easyerp.service neu starten …"
  systemctl restart easyerp
  sleep 3
  systemctl is-active easyerp >/dev/null || die "easyerp.service ist nach dem Neustart nicht aktiv."
fi

log "Prüfung Discovery …"
code="$(curl -sS -o /tmp/easyerp-oidc.json -w '%{http_code}' "${ISSUER}/.well-known/openid-configuration" || true)"
if [[ "$code" != "200" ]]; then
  die "Discovery antwortet HTTP $code (erwartet 200)."
fi
python3 - <<PY
import json
doc=json.load(open("/tmp/easyerp-oidc.json"))
assert doc.get("issuer") == "${ISSUER}", doc
print("issuer", doc["issuer"])
print("jwks", doc.get("jwks_uri"))
PY

log "fertig — Dateiablage unter ${ISSUER}/dashboard/files"

#!/usr/bin/env bash
# Designbook: Penpot-Stack auf 127.0.0.1:9001.
# Die Simplave-Sitzung wird per OIDC übergeben; Penpot-Login bleibt aus.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/easyerp}"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
PENPOT_ENV="${PENPOT_ENV:-/etc/easyerp/penpot.env}"
SIMPLAVE_PROD_LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib"
# shellcheck source=scripts/prod/lib/domain.sh
source "${SIMPLAVE_PROD_LIB}/domain.sh"
DOMAIN="$(resolve_domain || true)"
[[ -n "$DOMAIN" ]] || { echo "Domain unbekannt (DOMAIN oder EASYERP_PUBLIC_APP_URL)" >&2; exit 1; }
APP_USER="${APP_USER:-easyerp}"
APP_PORT="${APP_PORT:-3500}"
COMPOSE_FILE="${APP_DIR}/services/penpot/docker-compose.yaml"
KEY_PATH="${DESIGNBOOK_OIDC_KEY_PATH:-/etc/easyerp/designbook-oidc.pem}"
SESSION_HTML="${DESIGNBOOK_SESSION_HTML:-/etc/caddy/designbook-easyerp-session.html}"
MODE="${1:-}"

log() { echo "[ensure-penpot] $*"; }
die() { echo "[ensure-penpot] FEHLER: $*" >&2; exit 1; }

command -v python3 >/dev/null 2>&1 || die "python3 fehlt"

public_url="https://designbook.${DOMAIN}"
app_origin="https://${DOMAIN}"
issuer="${app_origin}/api/designbook/oidc"
app_ip="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1 { print $1 }')"
[[ -n "$app_ip" ]] || die "Keine öffentliche IPv4 für ${DOMAIN}"

install -d -m 755 "$(dirname "$ENV_FILE")" "$(dirname "$PENPOT_ENV")" /etc/caddy

if [[ ! -f "$ENV_FILE" ]]; then
  umask 077
  : > "$ENV_FILE"
fi

if ! grep -qE '^[[:space:]]*DESIGNBOOK_PUBLIC_URL=' "$ENV_FILE"; then
  printf '\nDESIGNBOOK_PUBLIC_URL=%s\n' "$public_url" >> "$ENV_FILE"
  log "DESIGNBOOK_PUBLIC_URL in der App-Env ergänzt."
fi

if [[ ! -s "$PENPOT_ENV" ]]; then
  secret="$(python3 -c 'import secrets; print(secrets.token_urlsafe(64), end="")')"
  dbpass="$(python3 -c 'import secrets; print(secrets.token_hex(24), end="")')"
  umask 077
  cat > "$PENPOT_ENV" <<EOF
PENPOT_PUBLIC_URI=${public_url}
PENPOT_SECRET_KEY=${secret}
PENPOT_DB_PASSWORD=${dbpass}
PENPOT_ALLOWED_ORIGINS=${app_origin}
EOF
  chmod 600 "$PENPOT_ENV"
  log "Penpot-Env angelegt (Secrets werden nicht ausgegeben)."
fi

python3 - "$ENV_FILE" "$PENPOT_ENV" "$KEY_PATH" "$APP_USER" "$issuer" "$app_origin" "$public_url" "$DOMAIN" "$app_ip" <<'PY'
import pathlib, re, secrets, sys
from urllib.parse import quote
env_path, penpot_path, key_path, app_user, issuer, app_origin, public_url, domain, app_ip = sys.argv[1:]

def read(path):
    file = pathlib.Path(path)
    return file.read_text() if file.exists() else ""

def value(text, key):
    match = re.search(rf"(?m)^[ \t]*{re.escape(key)}=(.*)$", text)
    return match.group(1).strip() if match else ""

def set_key(path, key, val):
    file = pathlib.Path(path)
    text = read(path)
    if value(text, key) == val:
        return
    lines = []
    found = False
    for line in text.splitlines():
        if re.match(rf"^[ \t]*{re.escape(key)}=", line):
            lines.append(f"{key}={val}")
            found = True
        else:
            lines.append(line)
    if not found:
        lines.append(f"{key}={val}")
    file.write_text("\n".join(lines).rstrip("\n") + "\n")

def ensure(path, key, val):
    file = pathlib.Path(path)
    text = read(path)
    if value(text, key):
        return
    with file.open("a") as handle:
        if text and not text.endswith("\n"):
            handle.write("\n")
        handle.write(f"{key}={val}\n")

app = read(env_path)
client_secret = value(app, "DESIGNBOOK_OIDC_CLIENT_SECRET") or secrets.token_urlsafe(48)
key_id = value(app, "DESIGNBOOK_OIDC_KEY_ID") or secrets.token_hex(8)
ensure(env_path, "DESIGNBOOK_OIDC_CLIENT_ID", "easyerp")
ensure(env_path, "DESIGNBOOK_OIDC_CLIENT_SECRET", client_secret)
ensure(env_path, "DESIGNBOOK_OIDC_KEY_ID", key_id)
ensure(env_path, "DESIGNBOOK_OIDC_KEY_PATH", key_path)

app = read(env_path)
client_secret = value(app, "DESIGNBOOK_OIDC_CLIENT_SECRET")
key_id = value(app, "DESIGNBOOK_OIDC_KEY_ID")
penpot = {
    "PENPOT_PUBLIC_URI": public_url,
    "PENPOT_ALLOWED_ORIGINS": app_origin,
    "PENPOT_OIDC_CLIENT_ID": "easyerp",
    "PENPOT_OIDC_CLIENT_SECRET": client_secret,
    "PENPOT_OIDC_BASE_URI": issuer,
    "PENPOT_OIDC_AUTH_URI": f"{issuer}/authorize",
    "PENPOT_OIDC_TOKEN_URI": f"{issuer}/token",
    "PENPOT_OIDC_USER_URI": f"{issuer}/userinfo",
    "PENPOT_OIDC_JWKS_URI": f"{issuer}/jwks",
    "PENPOT_OIDC_USER_INFO_SOURCE": "userinfo",
    "PENPOT_OIDC_APP_HOST": domain,
}
for key, val in penpot.items():
    ensure(penpot_path, key, val)
set_key(penpot_path, "PENPOT_OIDC_APP_IP", app_ip)
db_password = value(read(penpot_path), "PENPOT_DB_PASSWORD")
if db_password:
    set_key(
        env_path,
        "DESIGNBOOK_PENPOT_DATABASE_URL",
        "postgresql://penpot:" + quote(db_password, safe="") + "@127.0.0.1:55432/penpot",
    )
PY

if [[ ! -s "$KEY_PATH" ]]; then
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$KEY_PATH"
  log "Designbook-Signaturschlüssel angelegt."
fi
if id "$APP_USER" >/dev/null 2>&1; then
  chown "root:${APP_USER}" "$KEY_PATH" || true
fi
chmod 640 "$KEY_PATH"
rm -f "${KEY_PATH}.meta"

python3 - "$SESSION_HTML" "$app_origin" <<'PY'
import pathlib, sys
path, origin = sys.argv[1:]
html = f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Designbook</title>
<style>html,body{{margin:0;height:100%;background:#111;color:#eee;font:14px/1.4 system-ui,sans-serif}}p{{margin:24px}}</style>
</head>
<body>
<p id="msg">Designbook wird geöffnet …</p>
<script>
(async function () {{
  var msg = document.getElementById("msg");
  var allowed = {origin!r} + "/api/designbook/oidc/authorize";
  try {{
    var res = await fetch("/api/auth/oidc", {{
      method: "POST",
      credentials: "same-origin",
      headers: {{ accept: "application/json", "content-type": "application/json" }},
      body: JSON.stringify({{ provider: "oidc" }})
    }});
    var data = await res.json();
    var next = data["redirect-uri"] || data.redirectUri;
    if (typeof next === "string" && next.indexOf(allowed) === 0) {{
      location.replace(next);
      return;
    }}
    msg.textContent = "Die Kontoübergabe ist nicht eingerichtet.";
  }} catch (e) {{
    msg.textContent = "Die Kontoübergabe ist fehlgeschlagen.";
  }}
}})();
</script>
</body>
</html>
"""
pathlib.Path(path).write_text(html)
PY
chmod 644 "$SESSION_HTML"

if [[ "$MODE" == "--env-only" ]]; then
  log "OIDC-Umgebung steht. Container bleiben unangetastet."
  exit 0
fi

[[ -f "$COMPOSE_FILE" ]] || die "Compose-Datei fehlt: $COMPOSE_FILE"
command -v docker >/dev/null 2>&1 || die "docker fehlt"

ensure_caddy() {
  local caddyfile="${CADDYFILE:-/etc/caddy/Caddyfile}"
  [[ -f "$caddyfile" ]] || die "Caddyfile fehlt: $caddyfile"
  local backup="${caddyfile}.bak-penpot"
  cp "$caddyfile" "$backup"
  python3 - "$caddyfile" "$DOMAIN" "$APP_PORT" <<'PY'
import pathlib, sys
path, domain, port = sys.argv[1:]
text = pathlib.Path(path).read_text()

def insert(text, header, snippet, marker):
    if marker in text:
        return text
    lines = text.splitlines(keepends=True)
    for index, line in enumerate(lines):
        if line.startswith(header) or line.strip() == header:
            lines.insert(index + 1, snippet)
            return "".join(lines)
    return text

apex = (
    "\t# easyerp-oidc-frame\n"
    "\thandle /api/designbook/oidc/authorize* {\n"
    f"\t\treverse_proxy 127.0.0.1:{port} {{\n"
    "\t\t\theader_up X-Forwarded-Proto {scheme}\n"
    "\t\t\theader_up X-Forwarded-Host {host}\n"
    "\t\t\theader_down -X-Frame-Options\n"
    "\t\t\theader_down -Content-Security-Policy\n"
    f"\t\t\theader_down Content-Security-Policy \"frame-ancestors 'self' https://designbook.{domain}\"\n"
    "\t\t}\n"
    "\t}\n"
)
session = (
    "\t# easyerp-session\n"
    "\thandle /easyerp-session {\n"
    "\t\troot * /etc/caddy\n"
    "\t\trewrite * /designbook-easyerp-session.html\n"
    "\t\theader -X-Frame-Options\n"
    "\t\tfile_server\n"
    "\t}\n"
)
updated = insert(text, f"{domain} {{", apex, "easyerp-oidc-frame")
updated = insert(updated, f"designbook.{domain} {{", session, "easyerp-session")
if f"designbook.{domain}" not in updated:
    updated = updated.rstrip() + f"""

designbook.{domain} {{
	request_body {{
		max_size 350MB
	}}
	# easyerp-session
	handle /easyerp-session {{
		root * /etc/caddy
		rewrite * /designbook-easyerp-session.html
		header -X-Frame-Options
		file_server
	}}
	handle {{
		reverse_proxy 127.0.0.1:9001 {{
			header_up X-Forwarded-Proto {{scheme}}
			header_up X-Forwarded-Host {{host}}
			header_down -X-Frame-Options
		}}
	}}
}}
"""
pathlib.Path(path).write_text(updated if updated.endswith("\n") else updated + "\n")
PY
  if ! caddy validate --config "$caddyfile" >/dev/null; then
    mv "$backup" "$caddyfile"
    die "Caddyfile nach Designbook-Anpassung ungültig, Änderung zurückgenommen."
  fi
  if ! systemctl reload caddy; then
    mv "$backup" "$caddyfile"
    systemctl reload caddy || true
    die "Caddy konnte die Designbook-Anpassung nicht laden."
  fi
  log "Caddy liefert die Kontoübergabe aus."
}

log "Starte Penpot-Compose …"
docker compose --env-file "$PENPOT_ENV" -p easyerp-penpot -f "$COMPOSE_FILE" up -d
ensure_caddy

for _ in $(seq 1 90); do
  if curl -fsS -o /dev/null --max-time 3 "http://127.0.0.1:9001/"; then
    log "Penpot antwortet auf 127.0.0.1:9001"
    exit 0
  fi
  sleep 2
done

die "Penpot antwortet nicht auf 127.0.0.1:9001"

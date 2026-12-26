#!/usr/bin/env bash
# EasyERP — Produktions-Bootstrap (jungfräulicher Linux-Server)
#
# Installiert Node 22, Docker, App (Build), systemd und Caddy + Let's Encrypt.
# Danach: Browser → /configure/database (DB + Schema + Admin).
# Atlas/KI: bewusst NICHT hier — siehe docs/ops/KI_KNOTEN_EINRICHTEN.md
# marketing-site/ ist ein eigenes Next.js-Projekt und wird nach dem Checkout
# entfernt — nie nach /opt/easyerp deployen (siehe scripts/prod/rsync-excludes.txt).
#
# Nutzung (als root):
#   DOMAIN=erp.example.com \
#   GIT_URL=https://github.com/TOO-Steyer-Engineering/Simplave.git \
#   GIT_REPO_SLUG=TOO-Steyer-Engineering/Simplave \
#   bash scripts/prod/install-prod.sh
#
# Für ein privates Repo: GIT_URL=git@github.com:<owner>/<repo>.git (Deploy-Key)
# oder GITHUB_TOKEN=… setzen.
#
# Updates einer laufenden Instanz: scripts/prod/deploy-prod.sh
# (Build in /opt/easyerp-staging, kurzer Swap — nicht dieses Skript).
#
# Oder nach Clone bereits vorhanden:
#   APP_DIR=/opt/easyerp DOMAIN=... bash /opt/easyerp/scripts/prod/install-prod.sh
#
set -euo pipefail

DOMAIN="${DOMAIN:-}"
APP_DIR="${APP_DIR:-/opt/easyerp}"
APP_USER="${APP_USER:-easyerp}"
APP_PORT="${APP_PORT:-3500}"
GIT_URL="${GIT_URL:-}"
GIT_REPO_SLUG="${GIT_REPO_SLUG:-}"
GIT_REF="${GIT_REF:-main}"
ACME_EMAIL="${ACME_EMAIL:-}"
ENV_FILE="${ENV_FILE:-/etc/easyerp/easyerp.env}"
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"
LIVEKIT_CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-/etc/easyerp/livekit-runtime.yaml}"
ENV_RUNNER="${ENV_RUNNER:-$APP_DIR/scripts/prod/lib/run-with-systemd-env.py}"
DEPLOY_KEY="${DEPLOY_KEY:-/root/.ssh/easyerp_deploy}"
SKIP_CLONE="${SKIP_CLONE:-0}"
SKIP_BUILD="${SKIP_BUILD:-0}"
LETSENCRYPT_STAGING="${LETSENCRYPT_STAGING:-0}"

log()  { echo "[easyerp-prod] $*"; }
ok()   { echo "[easyerp-prod] ✔ $*"; }
die()  { echo "[easyerp-prod] FEHLER: $*" >&2; exit 1; }
need_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    die "Bitte als root ausführen."
  fi
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Befehl fehlt: $1"
}

install_base_packages() {
  log "Basispakete …"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq \
    ca-certificates curl dnsutils gnupg git python3 ufw \
    apt-transport-https debian-keyring debian-archive-keyring >/dev/null
  ok "Basispakete"
}

install_ocr_packages() {
  log "Belegscan-OCR (Tesseract + Poppler) …"
  export DEBIAN_FRONTEND=noninteractive
  apt-get install -y -qq tesseract-ocr tesseract-ocr-deu poppler-utils >/dev/null
  ok "Tesseract/Poppler"
}

install_node22() {
  if command -v node >/dev/null 2>&1; then
    local major
    major="$(node -p "process.versions.node.split('.')[0]")"
    if [[ "$major" -ge 22 ]]; then
      ok "Node.js $(node -v) vorhanden"
      return
    fi
    log "Node.js $major zu alt — installiere 22 …"
  else
    log "Installiere Node.js 22 …"
  fi
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs >/dev/null
  ok "Node.js $(node -v) / npm $(npm -v)"
}

install_docker() {
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    ok "Docker läuft ($(docker --version))"
    return
  fi
  log "Installiere Docker Engine …"
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
  ok "Docker $(docker --version)"
}

install_caddy() {
  if command -v caddy >/dev/null 2>&1; then
    ok "Caddy vorhanden ($(caddy version 2>/dev/null | head -1))"
    return
  fi
  log "Installiere Caddy …"
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    | tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  apt-get update -qq
  apt-get install -y -qq caddy >/dev/null
  ok "Caddy installiert"
}

ensure_app_user() {
  if id "$APP_USER" >/dev/null 2>&1; then
    ok "User $APP_USER vorhanden"
  else
    useradd --system --create-home --home-dir "/home/${APP_USER}" --shell /usr/sbin/nologin "$APP_USER"
    ok "User $APP_USER angelegt"
  fi
  usermod -aG docker "$APP_USER" || true
}

ensure_deploy_key_hint() {
  require_domain
  # HTTPS-Token-Clone braucht keinen Deploy-Key
  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    ok "GITHUB_TOKEN gesetzt — Clone per HTTPS"
    return
  fi
  # Öffentliches Repo per HTTPS: weder Token noch Deploy-Key nötig.
  if [[ "$GIT_URL" == https://* ]]; then
    ok "Clone per HTTPS ($GIT_URL)"
    return
  fi
  if [[ -f "$DEPLOY_KEY" ]]; then
    ok "Deploy-Key: $DEPLOY_KEY"
    return
  fi
  log "Kein Deploy-Key unter $DEPLOY_KEY — erzeuge einen …"
  mkdir -p "$(dirname "$DEPLOY_KEY")"
  ssh-keygen -t ed25519 -N "" -f "$DEPLOY_KEY" -C "easyerp-prod-${DOMAIN}"
  echo ""
  echo "======= Deploy-Key (öffentlich) — als Deploy Key im GitHub-Repo hinterlegen ======="
  cat "${DEPLOY_KEY}.pub"
  echo "=================================================================================="
  echo "gh repo deploy-key add ${DEPLOY_KEY}.pub -R OWNER/REPO --title easyerp-prod"
  echo "Alternativ: GITHUB_TOKEN=… (repo read) setzen und Skript erneut starten."
  echo ""
  if [[ "${ALLOW_MISSING_DEPLOY_KEY:-0}" != "1" ]] && [[ ! -d "$APP_DIR/.git" ]]; then
    die "Deploy-Key neu erzeugt. Bitte im Repo hinterlegen und Skript erneut starten (oder GITHUB_TOKEN / SKIP_CLONE=1)."
  fi
}

# Marketing-Website und ähnliche Bäume gehören nicht nach /opt/easyerp.
strip_non_app_trees() {
  if [[ -e "${APP_DIR}/marketing-site" ]]; then
    rm -rf "${APP_DIR}/marketing-site"
    log "marketing-site/ entfernt (kein Bestandteil des EasyERP-Deploys)"
  fi
}

clone_or_update_repo() {
  mkdir -p "$(dirname "$APP_DIR")"

  if [[ "$SKIP_CLONE" == "1" ]]; then
    [[ -d "$APP_DIR" ]] || die "SKIP_CLONE=1 aber $APP_DIR fehlt"
    strip_non_app_trees
    ok "Clone übersprungen ($APP_DIR)"
    return
  fi

  local clone_url="$GIT_URL"
  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    # https://github.com/org/repo.git
    clone_url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GIT_REPO_SLUG:?GIT_REPO_SLUG fehlt}.git"
    unset GIT_SSH_COMMAND
  else
    export GIT_SSH_COMMAND="ssh -i ${DEPLOY_KEY} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
  fi

  if [[ -d "$APP_DIR/.git" ]]; then
    log "Aktualisiere bestehendes Repo …"
    if [[ -n "${GITHUB_TOKEN:-}" ]]; then
      git -C "$APP_DIR" remote set-url origin "$clone_url"
    fi
    git -C "$APP_DIR" fetch --depth 1 origin "$GIT_REF"
    git -C "$APP_DIR" checkout -B "$GIT_REF" "FETCH_HEAD"
    strip_non_app_trees
    # Token nicht in remote URL belassen
    if [[ -n "${GITHUB_TOKEN:-}" ]]; then
      git -C "$APP_DIR" remote set-url origin "https://github.com/${GIT_REPO_SLUG}.git"
    fi
    ok "Repo auf $GIT_REF"
  else
    log "Klone → $APP_DIR …"
    rm -rf "$APP_DIR"
    git clone --depth 1 --branch "$GIT_REF" "$clone_url" "$APP_DIR"
    strip_non_app_trees
    if [[ -n "${GITHUB_TOKEN:-}" ]]; then
      git -C "$APP_DIR" remote set-url origin "https://github.com/${GIT_REPO_SLUG}.git"
    fi
    ok "Geklont"
  fi
}

write_npmrc() {
  # Nur das öffentliche npm-Registry; keine privaten Pakete.
  printf 'registry=https://registry.npmjs.org/\n' > "${APP_DIR}/.npmrc"
  ok ".npmrc geschrieben"
}

append_env_default() {
  local key="$1"
  local value="$2"
  if ! grep -qE "^[[:space:]]*${key}=" "$ENV_FILE"; then
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  fi
}

ensure_generated_livekit_secret() {
  local key="$1"
  local hex_bytes="$2"
  if grep -qE "^[[:space:]]*${key}=" "$ENV_FILE"; then
    [[ -f "$ENV_RUNNER" ]] || die "Sicherer Env-Runner fehlt: $ENV_RUNNER"
    local effective
    if ! effective="$(python3 "$ENV_RUNNER" --get "$ENV_FILE" "$key" 2>/dev/null)"; then
      die "Env-Datei enthält einen ungültigen oder doppelten aktiven Key: $key"
    fi
    if [[ -n "$effective" ]]; then
      return 0
    fi
    die "Aktiver Key ${key} ist leer. Den vorhandenen Eintrag belegen, nicht automatisch verdoppeln."
  fi
  local value
  value="$(python3 -c 'import secrets,sys; print(secrets.token_hex(int(sys.argv[1])), end="")' "$hex_bytes")"
  [[ "$value" =~ ^[0-9a-f]+$ ]] || die "LiveKit-Secret für ${key} konnte nicht erzeugt werden."
  printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  log "${key} erzeugt (Wert wird nicht ausgegeben)."
}

ensure_env_default() {
  local key="$1"
  local recommended="$2"
  if ! grep -qE "^[[:space:]]*${key}=" "$ENV_FILE"; then
    printf '%s=%s\n' "$key" "$recommended" >> "$ENV_FILE"
    return 0
  fi

  [[ -f "$ENV_RUNNER" ]] || die "Sicherer Env-Runner fehlt: $ENV_RUNNER"
  local effective
  if ! effective="$(python3 "$ENV_RUNNER" --get "$ENV_FILE" "$key" 2>/dev/null)"; then
    die "Env-Datei enthält einen ungültigen oder doppelten aktiven Key: $key"
  fi
  if [[ "$effective" != "$recommended" ]]; then
    log "WARN: ${key} ist bereits gesetzt und weicht vom empfohlenen Ziel ab; vorhandener Wert bleibt unverändert."
  fi
}

require_domain() {
  [[ -n "$DOMAIN" ]] || die "DOMAIN setzen, z. B. DOMAIN=erp.example.com"
  [[ -n "$ACME_EMAIL" ]] || ACME_EMAIL="admin@${DOMAIN}"
}

write_env_file() {
  require_domain
  mkdir -p "$(dirname "$ENV_FILE")"
  local public_url="https://${DOMAIN}"
  if [[ ! -f "$ENV_FILE" ]]; then
    printf '%s\n' "# EasyERP Produktion — generiert von install-prod.sh" > "$ENV_FILE"
  else
    log "Bestehende Env-Datei bleibt erhalten; fehlende nicht geheime Defaults werden ergänzt."
  fi
  if [[ -s "$ENV_FILE" && -n "$(tail -c 1 "$ENV_FILE")" ]]; then
    printf '\n' >> "$ENV_FILE"
  fi

  append_env_default "NODE_ENV" "production"
  append_env_default "HOST" "127.0.0.1"
  append_env_default "PORT" "$APP_PORT"
  append_env_default "EASYERP_APP_URL" "$public_url"
  append_env_default "EASYERP_PUBLIC_APP_URL" "$public_url"
  append_env_default "NEXT_PUBLIC_APP_URL" "$public_url"
  append_env_default "NEXT_PUBLIC_SITE_URL" "$public_url"
  append_env_default "DESIGNBOOK_PUBLIC_URL" "https://designbook.${DOMAIN}"

  ensure_env_default "LIVEKIT_WS_URL" "wss://rtc.${DOMAIN}"
  ensure_env_default "LIVEKIT_HEALTH_URL" "http://127.0.0.1:7880/"
  ensure_generated_livekit_secret "LIVEKIT_API_KEY" 8
  ensure_generated_livekit_secret "LIVEKIT_API_SECRET" 32

  chmod 640 "$ENV_FILE"
  chown root:"$APP_USER" "$ENV_FILE" 2>/dev/null || chmod 600 "$ENV_FILE"
  ok "Env: $ENV_FILE"
}

npm_install_and_build() {
  cd "$APP_DIR"
  strip_non_app_trees

  # Wichtig: tsx + @tailwindcss/postcss liegen in devDependencies.
  # NODE_ENV=production würde npm ci dazu bringen, sie wegzulassen.
  log "npm ci / npm install (inkl. devDependencies für Build) …"
  if [[ -f package-lock.json ]]; then
    NODE_ENV=development npm ci
  else
    NODE_ENV=development npm install
  fi

  if [[ "$SKIP_BUILD" == "1" ]]; then
    ok "Build übersprungen"
    return
  fi

  local env_runner="${APP_DIR}/scripts/prod/lib/run-with-systemd-env.py"
  [[ -f "$env_runner" ]] || die "Sicherer Env-Runner fehlt: $env_runner"
  log "npm run build (kann mehrere Minuten dauern) …"
  python3 "$env_runner" "$ENV_FILE" npm run build
  ok "Build fertig"
}

write_systemd_unit() {
  cat > /etc/systemd/system/easyerp.service <<EOF
[Unit]
Description=EasyERP Production
After=network-online.target docker.service
Wants=network-online.target
Requires=docker.service

[Service]
Type=simple
User=${APP_USER}
Group=${APP_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${ENV_FILE}
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
TimeoutStartSec=120
# genug Headroom für Next + Schema-Jobs
LimitNOFILE=65535
# Docker-Socket: User in Gruppe docker
SupplementaryGroups=docker

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable easyerp.service
  ok "systemd easyerp.service"
}

write_caddyfile() {
  require_domain
  mkdir -p "$(dirname "$CADDYFILE")"
  if [[ "$LETSENCRYPT_STAGING" == "1" ]]; then
    cat > "$CADDYFILE" <<EOF
{
	email ${ACME_EMAIL}
}

${DOMAIN} {
	tls ${ACME_EMAIL} {
		ca https://acme-staging-v02.api.letsencrypt.org/directory
	}
	request_body /api/livekit/webhook {
		max_size 256KB
	}
	encode gzip
	# easyerp-oidc-frame
	handle /api/designbook/oidc/authorize* {
		reverse_proxy 127.0.0.1:${APP_PORT} {
			header_up X-Forwarded-Proto {scheme}
			header_up X-Forwarded-Host {host}
			header_down -X-Frame-Options
			header_down -Content-Security-Policy
			header_down Content-Security-Policy "frame-ancestors 'self' https://designbook.${DOMAIN}"
		}
	}
	reverse_proxy 127.0.0.1:${APP_PORT} {
		header_up X-Forwarded-Proto {scheme}
		header_up X-Forwarded-Host {host}
	}
}

rtc.${DOMAIN} {
	tls ${ACME_EMAIL} {
		ca https://acme-staging-v02.api.letsencrypt.org/directory
	}
	reverse_proxy 127.0.0.1:7880
}

designbook.${DOMAIN} {
	tls ${ACME_EMAIL} {
		ca https://acme-staging-v02.api.letsencrypt.org/directory
	}
	request_body {
		max_size 350MB
	}
	# easyerp-session
	handle /easyerp-session {
		root * /etc/caddy
		rewrite * /designbook-easyerp-session.html
		header -X-Frame-Options
		file_server
	}
	handle {
		reverse_proxy 127.0.0.1:9001 {
			header_up X-Forwarded-Proto {scheme}
			header_up X-Forwarded-Host {host}
			header_down -X-Frame-Options
		}
	}
}

www.${DOMAIN} {
	redir https://${DOMAIN}{uri} permanent
}
EOF
  else
    cat > "$CADDYFILE" <<EOF
{
	email ${ACME_EMAIL}
}

${DOMAIN} {
	request_body /api/livekit/webhook {
		max_size 256KB
	}
	encode gzip
	# easyerp-oidc-frame
	handle /api/designbook/oidc/authorize* {
		reverse_proxy 127.0.0.1:${APP_PORT} {
			header_up X-Forwarded-Proto {scheme}
			header_up X-Forwarded-Host {host}
			header_down -X-Frame-Options
			header_down -Content-Security-Policy
			header_down Content-Security-Policy "frame-ancestors 'self' https://designbook.${DOMAIN}"
		}
	}
	reverse_proxy 127.0.0.1:${APP_PORT} {
		header_up X-Forwarded-Proto {scheme}
		header_up X-Forwarded-Host {host}
	}
}

rtc.${DOMAIN} {
	reverse_proxy 127.0.0.1:7880
}

designbook.${DOMAIN} {
	request_body {
		max_size 350MB
	}
	# easyerp-session
	handle /easyerp-session {
		root * /etc/caddy
		rewrite * /designbook-easyerp-session.html
		header -X-Frame-Options
		file_server
	}
	handle {
		reverse_proxy 127.0.0.1:9001 {
			header_up X-Forwarded-Proto {scheme}
			header_up X-Forwarded-Host {host}
			header_down -X-Frame-Options
		}
	}
}

www.${DOMAIN} {
	redir https://${DOMAIN}{uri} permanent
}
EOF
  fi
  ok "Caddyfile → $CADDYFILE"
}

configure_firewall() {
  require_cmd ufw
  ufw allow OpenSSH >/dev/null 2>&1 || ufw allow 22/tcp >/dev/null 2>&1 || true
  ufw allow 80/tcp >/dev/null 2>&1 || true
  ufw allow 443/tcp >/dev/null 2>&1 || true
  ufw allow 7881/tcp >/dev/null
  ufw allow 3478/udp >/dev/null
  ufw allow 50000:50050/udp >/dev/null
  # Nicht blind --force enable auf fremden Setups; nur wenn inactive
  if ufw status 2>/dev/null | grep -qi inactive; then
    echo "y" | ufw enable >/dev/null 2>&1 || true
  fi
  ok "Firewall: SSH/80/443 + LiveKit 7881/tcp, 3478/udp, 50000:50050/udp"
}

ensure_penpot() {
  local script="${APP_DIR}/scripts/prod/ensure-penpot.sh"
  [[ -f "$script" ]] || die "Penpot-Ensure-Skript fehlt: $script"
  if ! APP_DIR="$APP_DIR" ENV_FILE="$ENV_FILE" DOMAIN="$DOMAIN" bash "$script"; then
    return 1
  fi
  ok "Penpot (Designbook) abgeglichen"
}

ensure_livekit() {
  local script="${APP_DIR}/scripts/prod/ensure-livekit.sh"
  [[ -f "$script" ]] || die "LiveKit-Ensure-Skript fehlt: $script"
  if ! APP_DIR="$APP_DIR" ENV_FILE="$ENV_FILE" \
    LIVEKIT_CONFIG_PATH="$LIVEKIT_CONFIG_PATH" bash "$script"; then
    return 1
  fi
  ok "LiveKit abgeglichen"
}

fix_ownership() {
  chown -R "${APP_USER}:${APP_USER}" "$APP_DIR"
  # data/ muss schreibbar sein (runtime-config, install-status)
  mkdir -p "${APP_DIR}/data" "${APP_DIR}/tmp"
  chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}/data" "${APP_DIR}/tmp"
  ok "Besitz $APP_USER auf $APP_DIR"
}

start_services() {
  systemctl restart caddy
  systemctl restart easyerp
  sleep 3
  systemctl --no-pager --full status caddy | head -15 || true
  systemctl --no-pager --full status easyerp | head -20 || true
}

wait_health() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  # shellcheck source=lib/public-health.sh
  source "${script_dir}/lib/public-health.sh"
  local origin_ip
  origin_ip="$(public_health_origin_ip)"
  log "Warte auf App, Origin-TLS, LiveKit-HTTPS und direkte rtc/turn-DNS-Ziele (${origin_ip}) …"
  local i
  for i in $(seq 1 60); do
    if public_health_wait "$DOMAIN" "$APP_PORT" "$origin_ip"; then
      ok "App und LiveKit-HTTPS über Origin ${origin_ip} erreichbar"
      public_health_warn_dns_proxy "$DOMAIN" "$origin_ip" || true
      return 0
    fi
    sleep 5
  done
  echo ""
  echo "Warnung: HTTPS-Health noch nicht grün. Prüfe:"
  echo "  journalctl -u easyerp -n 80 --no-pager"
  echo "  journalctl -u caddy -n 80 --no-pager"
  echo "  curl -vI --resolve ${DOMAIN}:443:127.0.0.1 https://${DOMAIN}/auth/login"
  echo "  curl -vI --resolve ${DOMAIN}:443:${origin_ip} https://${DOMAIN}/auth/login"
  echo "  curl -vI --resolve rtc.${DOMAIN}:443:${origin_ip} https://rtc.${DOMAIN}/"
  echo "  dig +short rtc.${DOMAIN} A @1.1.1.1"
  echo "  dig +short turn.${DOMAIN} A @1.1.1.1"
  return 1
}

print_next_steps() {
  cat <<EOF

════════════════════════════════════════════════════════════
  EasyERP Produktions-Bootstrap abgeschlossen

  URL:     https://${DOMAIN}
  Assistent: https://${DOMAIN}/configure/database

  Nächste Schritte (Kundenweg):
  1. Tab Datenbank → Self-Hosted → Container starten → Schema installieren
  2. Admin / Firma einrichten (First-Setup)
  3. Atlas (KI) später manuell:
     docs/ops/KI_KNOTEN_EINRICHTEN.md  oder Tab „KI“ im Assistenten

  Logs:
    journalctl -u easyerp -f
    journalctl -u caddy -f
════════════════════════════════════════════════════════════
EOF
}

main() {
  need_root
  log "Domain=$DOMAIN APP_DIR=$APP_DIR PORT=$APP_PORT REF=$GIT_REF"

  install_base_packages
  install_ocr_packages
  install_node22
  install_docker
  install_caddy
  ensure_app_user
  ensure_deploy_key_hint
  clone_or_update_repo
  write_npmrc
  write_env_file
  npm_install_and_build
  write_systemd_unit
  write_caddyfile
  configure_firewall
  ensure_livekit
  ensure_penpot
  fix_ownership
  start_services
  if ! wait_health; then
    if [[ "${EASYERP_ALLOW_UNHEALTHY_INSTALL:-0}" == "1" ]]; then
      echo "[easyerp-prod] WARN: EASYERP_ALLOW_UNHEALTHY_INSTALL=1 gesetzt." >&2
      echo "[easyerp-prod] WARN: Installation wird trotz fehlgeschlagener Health-Prüfung als Override fortgesetzt." >&2
    else
      die "Health-Prüfung fehlgeschlagen; Installation ist nicht erfolgreich abgeschlossen."
    fi
  fi
  print_next_steps
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi

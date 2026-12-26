#!/usr/bin/env bash
# Gemeinsame Erreichbarkeits-Checks für install-prod / deploy-prod.
# Nicht über /etc/hosts (127.0.1.1) — echte TLS-Pfade über Loopback und Origin-IP.
set -euo pipefail

public_health_origin_ip() {
  local configured="${ORIGIN_IP:-}"
  if [[ -n "$configured" ]]; then
    echo "$configured"
    return 0
  fi
  local detected=""
  detected="$(curl -fsS --max-time 5 -4 ifconfig.me 2>/dev/null || true)"
  if [[ -n "$detected" ]]; then
    echo "$detected"
    return 0
  fi
  hostname -I 2>/dev/null | awk '{print $1}'
}

public_health_is_cloudflare_ip() {
  local ip="${1:-}"
  [[ -z "$ip" ]] && return 1
  python3 - "$ip" <<'PY'
import ipaddress, sys
ip = sys.argv[1]
try:
    addr = ipaddress.ip_address(ip)
except ValueError:
    raise SystemExit(1)
# Bekannte Cloudflare-IPv4/IPv6-Ranges (Proxy-Edge).
ranges = [
    "104.16.0.0/12",
    "172.64.0.0/13",
    "188.114.96.0/22",
    "2606:4700::/32",
]
for block in ranges:
    if addr in ipaddress.ip_network(block):
        raise SystemExit(0)
raise SystemExit(1)
PY
}

public_health_dns_summary() {
  local domain="${1:-}"
  local record_type="${2:-A}"
  # Öffentlicher Resolver — nicht /etc/hosts (127.0.1.1 auf dem Host).
  dig +short "$domain" "$record_type" @1.1.1.1 2>/dev/null | sort -u
}

public_health_dns_records_match() {
  local domain="${1:-}"
  local record_type="${2:-A}"
  local expected="${3:-}"

  local found=0
  local ip
  while IFS= read -r ip; do
    [[ -z "$ip" ]] && continue
    found=1
    [[ "$ip" == "$expected" ]] || return 1
  done < <(public_health_dns_summary "$domain" "$record_type")
  [[ "$found" == "1" ]]
}

public_health_dns_has_records() {
  local domain="${1:-}"
  local record_type="${2:-A}"
  local value
  while IFS= read -r value; do
    [[ -z "$value" ]] || return 0
  done < <(public_health_dns_summary "$domain" "$record_type")
  return 1
}

public_health_media_dns_matches_origin() {
  local domain="${1:-}"
  local origin_ipv4="${2:-}"
  local expected_ipv6="${3:-}"

  public_health_dns_records_match "$domain" "A" "$origin_ipv4" || return 1
  if [[ -n "$expected_ipv6" ]]; then
    public_health_dns_records_match "$domain" "AAAA" "$expected_ipv6"
  else
    ! public_health_dns_has_records "$domain" "AAAA"
  fi
}

public_health_livekit_auth_challenge() {
  local rtc_domain="${1:-}"
  local origin_ip="${2:-}"
  local invalid_token="invalid"
  local response status
  response="$(
    curl --http1.1 -sS -i --connect-timeout 5 --max-time 10 \
      --resolve "${rtc_domain}:443:${origin_ip}" \
      -H 'Connection: Upgrade' \
      -H 'Upgrade: websocket' \
      -H 'Sec-WebSocket-Version: 13' \
      -H 'Sec-WebSocket-Key: MDEyMzQ1Njc4OWFiY2RlZg==' \
      -w $'\n__STATUS__:%{http_code}' \
      "https://${rtc_domain}/rtc?access_token=${invalid_token}" 2>/dev/null || true
  )"
  status="$(
    printf '%s\n' "$response" \
      | awk -F: '/^__STATUS__:/ {print $2}' \
      | tr -d '[:space:]'
  )"
  [[ "$status" == "401" ]] || return 1
  printf '%s\n' "$response" | grep -Eqi \
    'invalid (authorization )?token|could not parse token'
}

public_health_livekit_ready() {
  public_health_livekit_auth_challenge "$@"
}

public_health_wait() {
  local domain="${1:?Domain fehlt}"
  local app_port="${2:-3500}"
  local origin_ip="${3:-$(public_health_origin_ip)}"
  local expected_ipv6="${ORIGIN_IPV6:-}"
  local rtc_domain="rtc.${domain}"
  local turn_domain="turn.${domain}"
  local app_url="http://127.0.0.1:${app_port}/auth/login"
  local caddy_url="https://${domain}/auth/login"
  local origin_url="https://${domain}/auth/login"

  local i
  for i in $(seq 1 45); do
    if curl -fsS -o /dev/null --max-time 3 "$app_url" 2>/dev/null; then
      if curl -fsS -o /dev/null --max-time 5 \
        --resolve "${domain}:443:127.0.0.1" "$caddy_url" 2>/dev/null; then
        if curl -fsS -o /dev/null --max-time 8 \
          --resolve "${domain}:443:${origin_ip}" "$origin_url" 2>/dev/null; then
          if public_health_media_dns_matches_origin \
            "$rtc_domain" "$origin_ip" "$expected_ipv6" \
            && public_health_media_dns_matches_origin \
              "$turn_domain" "$origin_ip" "$expected_ipv6" \
            && public_health_livekit_ready "$rtc_domain" "$origin_ip"; then
            return 0
          fi
        fi
      fi
    fi
    sleep 1
  done
  return 1
}

public_health_warn_dns_proxy() {
  local domain="${1:?Domain fehlt}"
  local origin_ip="${2:-$(public_health_origin_ip)}"
  local proxied=0
  local ip
  while IFS= read -r ip; do
    [[ -z "$ip" ]] && continue
    if public_health_is_cloudflare_ip "$ip"; then
      proxied=1
    elif [[ "$ip" != "$origin_ip" ]]; then
      echo "[easyerp-health] WARN: A ${ip} ≠ Origin ${origin_ip}"
    fi
  done < <(public_health_dns_summary "$domain")

  if [[ "$proxied" == "1" ]]; then
    echo "[easyerp-health] WARN: Öffentliche DNS-A-Records zeigen auf Cloudflare-Proxy."
    echo "[easyerp-health] WARN: In manchen Regionen nicht erreichbar — DNS-only setzen:"
    echo "[easyerp-health] WARN:   bash scripts/prod/ensure-cloudflare-dns-direct.sh"
    return 1
  fi
  return 0
}

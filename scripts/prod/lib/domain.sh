#!/usr/bin/env bash
# Öffentliche Domain der Installation ermitteln, ohne sie im Code festzuschreiben.
# Reihenfolge: $DOMAIN, dann die App-URL aus der Env-Datei, dann der Host von LIVEKIT_WS_URL
# (ohne „rtc.“). Gibt nichts aus, wenn nichts gefunden wird.

simplave_env_value() {
  local file="$1" key="$2"
  [[ -r "$file" ]] || return 1
  grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 | cut -d= -f2- \
    | sed -E "s/^[[:space:]]*['\"]?//; s/['\"]?[[:space:]]*$//"
}

simplave_host_of() {
  local url="$1"
  url="${url#*://}"
  url="${url%%/*}"
  url="${url%%:*}"
  printf '%s' "$url"
}

resolve_domain() {
  if [[ -n "${DOMAIN:-}" ]]; then
    printf '%s' "$DOMAIN"
    return 0
  fi
  local file="${ENV_FILE:-/etc/easyerp/easyerp.env}" key value host
  for key in EASYERP_PUBLIC_APP_URL NEXT_PUBLIC_APP_URL EASYERP_APP_URL; do
    value="$(simplave_env_value "$file" "$key" 2>/dev/null || true)"
    if [[ -n "$value" ]]; then
      simplave_host_of "$value"
      return 0
    fi
  done
  value="$(simplave_env_value "$file" LIVEKIT_WS_URL 2>/dev/null || true)"
  if [[ -n "$value" ]]; then
    host="$(simplave_host_of "$value")"
    printf '%s' "${host#rtc.}"
    return 0
  fi
  return 1
}

#!/usr/bin/env bash
# EasyERP — Schneller UI-Deploy (Server).
#
# Für Änderungen ohne neue npm-Dependencies: node_modules + .next-Cache von Live
# wiederverwenden, nur next build in Staging.
#
# Auf dem Server (als root), nach rsync nach /opt/easyerp:
#   bash /opt/easyerp/scripts/prod/deploy-fast.sh
#
# Bei neuen Paketen in package-lock.json stattdessen deploy-prod.sh (oder FORCE_NPM_CI=1).
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

export SKIP_NPM_CI=1
export REUSE_NEXT_CACHE=1
export USE_TURBO_BUILD=1

exec bash "${SCRIPT_DIR}/deploy-prod.sh" "$@"

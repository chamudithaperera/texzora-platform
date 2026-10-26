#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $# == 1 && $1 =~ ^[a-f0-9]{40}$ ]] || { echo 'Usage: deploy.sh FULL_COMMIT_SHA' >&2; exit 1; }
export IMAGE_TAG=$1
cd /home/deploy/texzora
[[ $(pwd -P) == /home/deploy/texzora ]] || exit 1
exec 9>.deployment.lock
flock -n 9 || { echo 'Another Texzora deployment is running.' >&2; exit 1; }
# Use workflow-scoped registry credentials without overwriting MThreads Docker login.
if [[ -f /home/deploy/texzora/.registry/config.json ]]; then
  export DOCKER_CONFIG=/home/deploy/texzora/.registry
fi
bash deployment/preflight.sh
compose=(docker compose --env-file .env -p texzora-prod -f compose.prod.yml)
# Pull before touching any running containers. Never build on this shared host.
"${compose[@]}" pull
mkdir -p releases
if [[ -f releases/current ]]; then
  cp releases/current releases/previous
fi
# Abort before migration if an existing DB cannot be backed up.
if [[ -n $("${compose[@]}" ps --all -q db) ]]; then
  bash deployment/backup.sh
fi
"${compose[@]}" up -d --wait db
python3 deployment/provision-runtime.py .env compose.prod.yml texzora-prod
"${compose[@]}" --profile migration run --rm --no-deps migrate
"${compose[@]}" up -d --wait --wait-timeout 360
# Apply routing updates only when the Texzora HTTPS proxy is already enabled.
# Validate without published ports before changing the running proxy.
if [[ -n $("${compose[@]}" --profile https ps -q proxy) ]]; then
  "${compose[@]}" --profile https run --rm --no-deps proxy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
  "${compose[@]}" --profile https up -d --no-deps proxy
  "${compose[@]}" --profile https exec -T proxy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
fi
# HTTP checks exercise host mappings and frontend API routing.
for url in http://127.0.0.1:3100/ http://127.0.0.1:3101/ http://127.0.0.1:3102/ http://127.0.0.1:3103/ http://127.0.0.1:3101/api/public/plans http://127.0.0.1:3102/api/health; do
  curl --fail --silent --show-error --max-time 30 "$url" >/dev/null
done
# Unknown tenant proves that the gateway reaches the tenant-aware POS API.
status=$(curl --silent --show-error --max-time 30 -o /dev/null -w '%{http_code}' -H 'Host: restaurantpos.texzora.cloud' http://127.0.0.1:3101/unknown-restaurant/api/v1/pos/context)
[[ "$status" == 404 ]] || { echo "POS gateway smoke check failed: $status" >&2; exit 1; }
printf '%s\n' "$IMAGE_TAG" > releases/current
# Persist only the release tag; do not rewrite application secrets.
python3 - "$IMAGE_TAG" <<'PYCODE'
from pathlib import Path
import sys
p = Path('.env')
lines = [line for line in p.read_text().splitlines() if not line.startswith('IMAGE_TAG=')]
p.write_text('\n'.join(lines) + '\nIMAGE_TAG=' + sys.argv[1] + '\n')
p.chmod(0o600)
PYCODE
"${compose[@]}" ps
echo 'Texzora deployed. MThreads was not restarted or reconfigured.'
echo 'On failure, inspect Texzora logs. Do not automatically roll back database migrations.'

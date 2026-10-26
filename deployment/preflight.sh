#!/usr/bin/env bash
set -euo pipefail
cd /home/deploy/texzora
command -v docker >/dev/null
docker compose version
command -v flock >/dev/null
command -v curl >/dev/null
command -v ss >/dev/null
command -v python3 >/dev/null
[[ -s .env ]] || { echo "Create the private Texzora .env first." >&2; exit 1; }
# Refuse a path redirected into another application's directory.
[[ $(pwd -P) == /home/deploy/texzora ]] || exit 1
[[ $(stat -c %a .env) == 600 ]] || { echo "Run chmod 600 .env" >&2; exit 1; }
echo 'Current containers and host capacity:'
docker ps --format 'table {{.Names}}\t{{.Ports}}\t{{.Status}}'
free -h
df -h .
# Texzora's configured caps total about 2.8 GiB; reserve host headroom too.
# After first deployment, allow for memory already allocated to Texzora.
if ! docker ps --filter label=com.docker.compose.project=texzora-prod --format '{{.ID}}' | grep -q .; then
  available_kb=$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)
  (( available_kb >= 3145728 )) || { echo 'Need at least 3 GiB available RAM for first deployment; use a separate instance or review capacity.' >&2; exit 1; }
fi
available_kb=$(df -Pk . | awk 'NR==2 {print $4}')
(( available_kb >= 8388608 )) || { echo 'Need at least 8 GiB free disk before pulling release images.' >&2; exit 1; }
for port in 3100 3101 3102 3103; do
  owners=$(docker ps --filter "publish=$port" --format '{{.Label "com.docker.compose.project"}}')
  if [[ -n $owners && $owners != texzora-prod ]]; then
    echo "Port $port is owned by another Docker project." >&2; exit 1
  fi
  if ss -H -ltn "sport = :$port" | grep -q . && [[ $owners != texzora-prod ]]; then
    echo "Port $port is already occupied by a host service." >&2; exit 1
  fi
done
# Do not print the resolved config: it contains secrets.
IMAGE_TAG=${IMAGE_TAG:-preflight} docker compose --env-file .env -p texzora-prod -f compose.prod.yml config --quiet
echo 'Texzora preflight passed. No MThreads containers were changed.'

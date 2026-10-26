#!/usr/bin/env bash
set -euo pipefail
cd /home/deploy/texzora
[[ $(pwd -P) == /home/deploy/texzora ]] || exit 1
exec 9>.deployment.lock
flock -n 9 || { echo 'Another Texzora operation is running.' >&2; exit 1; }
expected_ip=${1:?Usage: activate-https.sh LIGHTSAIL_STATIC_IP}
python3 - "$expected_ip" <<'PYCODE'
import socket, sys
expected = sys.argv[1]
for host in ('texzora.cloud', 'restaurantpos.texzora.cloud', 'admin.texzora.cloud'):
    try:
        ips = {item[4][0] for item in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)}
    except socket.gaierror:
        raise SystemExit(f'DNS not ready for {host}. Point its A record to {expected}.')
    if ips != {expected}:
        raise SystemExit(f'DNS not ready for {host}: {sorted(ips)}; expected only {expected}. Check A/AAAA records.')
print('All Texzora DNS records point to the intended Lightsail IP.')
PYCODE
for port in 80 443; do
  owners=$(docker ps --filter "publish=$port" --format '{{.Label "com.docker.compose.project"}}')
  if [[ -n $owners && $owners != texzora-prod ]]; then
    echo "Port $port belongs to another Docker project; refusing to change it." >&2; exit 1
  fi
  if ss -H -ltn "sport = :$port" | grep -q . && [[ $owners != texzora-prod ]]; then
    echo "Port $port is already occupied; refusing to change it." >&2; exit 1
  fi
done
compose=(docker compose --env-file .env -p texzora-prod -f compose.prod.yml --profile https)
"${compose[@]}" pull proxy
"${compose[@]}" run --rm --no-deps proxy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
"${compose[@]}" up -d --no-deps proxy
"${compose[@]}" exec -T proxy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
for host in texzora.cloud restaurantpos.texzora.cloud admin.texzora.cloud; do
  # Allow certificate issuance to finish, but never bypass TLS validation.
  curl --fail --silent --show-error --retry 12 --retry-delay 10 --retry-all-errors --max-time 20 "https://$host/" >/dev/null
done
echo 'All three public Texzora sites passed HTTPS checks.'

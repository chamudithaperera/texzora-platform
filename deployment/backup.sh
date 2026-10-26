#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /home/deploy/texzora
[[ $(pwd -P) == /home/deploy/texzora ]] || exit 1
mkdir -p backups
backup="backups/texzora-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
# IMAGE_TAG is needed for Compose interpolation even when only querying db.
export IMAGE_TAG=${IMAGE_TAG:-backup}
compose=(docker compose --env-file .env -p texzora-prod -f compose.prod.yml)
trap 'rm -f "$backup.partial"' EXIT
"${compose[@]}" exec -T db pg_dump -U texzora -d texzora -Fc </dev/null > "$backup.partial"
[[ -s $backup.partial ]]
# Validate the archive catalogue; a full restore test remains an operator task.
"${compose[@]}" exec -T db pg_restore --list < "$backup.partial" >/dev/null
mv "$backup.partial" "$backup"
echo "Database backup: /home/deploy/texzora/$backup"
echo 'Copy this backup and the encryption key securely outside Lightsail.'

#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then
  echo 'Copy .env.example to .env and fill the database, encryption and bootstrap values first.' >&2
  exit 1
fi
set -a
. ./.env
set +a
exec mvn -f services/platform/pom.xml spring-boot:run

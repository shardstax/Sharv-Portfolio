#!/usr/bin/env bash
set -euo pipefail
case "$(uname -s)" in MINGW*|MSYS*) export MSYS_NO_PATHCONV=1;; esac
if [ "$#" -ne 2 ] || [ "$2" != "--confirm" ]; then echo "Usage: COMPOSE_FILE=compose.prod.yml bash scripts/restore.sh BACKUP_DIRECTORY --confirm" >&2; exit 2; fi
backup_dir=$1
test -s "$backup_dir/database.dump"
test -s "$backup_dir/media.tar.gz"
# Only archives containing UUID-named regular files created by this service are accepted.
listing=$(mktemp)
trap 'rm -f -- "$listing"' EXIT
tar -tzf "$backup_dir/media.tar.gz" > "$listing"
if grep -Ev -m1 '^\./$|^\./[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' "$listing" >/dev/null; then echo "Unexpected path in media archive" >&2; exit 1; fi
tar -tvzf "$backup_dir/media.tar.gz" > "$listing"
if grep -Ev -m1 '^[-d]' "$listing" >/dev/null; then echo "Unsupported file type in media archive" >&2; exit 1; fi
echo "Stopping the web service for restore."
docker compose stop web
docker compose up -d --wait db
docker compose exec -T db pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error -U portfolio -d portfolio < "$backup_dir/database.dump"
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U portfolio -d portfolio -c "TRUNCATE TABLE web_session" >/dev/null
docker compose run --rm -T --no-deps --user root --entrypoint sh web -c 'find /data/media -mindepth 1 -maxdepth 1 -type f -delete && tar -xzf - -C /data/media && chown -R 1000:1000 /data/media' < "$backup_dir/media.tar.gz"
docker compose up -d web
echo "Restore completed."

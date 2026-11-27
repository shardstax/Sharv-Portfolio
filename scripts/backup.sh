#!/usr/bin/env bash
set -euo pipefail
case "$(uname -s)" in MINGW*|MSYS*) export MSYS_NO_PATHCONV=1;; esac
umask 077
if [ "$#" -ne 1 ]; then echo "Usage: COMPOSE_FILE=compose.prod.yml bash scripts/backup.sh BACKUP_DIRECTORY" >&2; exit 2; fi
mkdir -p -- "$1"
backup_dir="$1/portfolio-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -- "$backup_dir"
docker compose exec -T db pg_dump -U portfolio -Fc portfolio > "$backup_dir/database.dump"
docker compose exec -T web tar -C /data/media -cf - . | gzip > "$backup_dir/media.tar.gz"
test -s "$backup_dir/database.dump"
tar -tzf "$backup_dir/media.tar.gz" >/dev/null
printf 'Backup created: %s\n' "$backup_dir"

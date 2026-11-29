#!/usr/bin/env bash
# Deploys the latest main on the server: back up, pull, rebuild, wait for health, and roll back
# to the previous version if the new one does not come up healthy.
# Usage (from the repository on the server): bash scripts/deploy.sh [--force]
set -euo pipefail
cd "$(dirname "$0")/.."

# Server-only overrides (such as sharing another stack's reverse proxy) live in compose.server.yml.
COMPOSE_FILE=compose.prod.yml
[ -f compose.server.yml ] && COMPOSE_FILE=compose.prod.yml:compose.server.yml
export COMPOSE_FILE
project=${COMPOSE_PROJECT_NAME:-$(basename "$PWD")}
image="${project}-web"
backups=${BACKUP_DIR:-/opt/portfolio-backups}

git fetch --quiet origin main
before=$(git rev-parse HEAD)
target=$(git rev-parse origin/main)
if [ "$before" = "$target" ] && [ "${1:-}" != "--force" ]; then
  echo "Already running $(git log -1 --format='%h %s'). Use --force to rebuild anyway."
  exit 0
fi

bash scripts/backup.sh "$backups"
docker tag "$image" "$image:previous"
git merge --ff-only --quiet origin/main
echo "Deploying $(git log -1 --format='%h %s')"

# A failed build leaves the running site untouched; only the checkout needs putting back.
if ! docker compose up -d --build; then
  git reset --hard --quiet "$before"
  echo "The build failed; the site is still running $(git log -1 --format=%h)." >&2
  exit 1
fi

container=$(docker compose ps -q web)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' "$container")
  [ "$status" = healthy ] && break
  sleep 3
done

if [ "$status" != healthy ]; then
  echo "The new version is not healthy ($status); rolling back to $(git log -1 --format=%h "$before")." >&2
  git reset --hard --quiet "$before"
  docker tag "$image:previous" "$image"
  docker compose up -d --no-build
  exit 1
fi

echo "Deployed $(git log -1 --format='%h %s') and it is healthy."

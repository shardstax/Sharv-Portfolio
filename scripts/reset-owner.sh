#!/bin/sh
set -eu
# Run interactively from the repository root. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose up -d --build --wait web
docker compose exec web node scripts/owner.mjs reset

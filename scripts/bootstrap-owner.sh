#!/bin/sh
set -eu
# Run from the repository root in an interactive terminal. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose up -d --build --wait web
docker compose exec web node scripts/owner.mjs create

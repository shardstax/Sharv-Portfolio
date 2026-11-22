#!/bin/sh
set -eu
# Run interactively from the repository root. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose build api
docker compose up -d --wait db
docker compose run --rm --no-deps api --server.port=0 --portfolio.reset-owner=true

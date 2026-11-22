#!/bin/sh
set -eu
# Run from the repository root in an interactive terminal.
docker compose build api
docker compose up -d --wait db
docker compose run --rm --no-deps api --server.port=0 --portfolio.bootstrap=true

$ErrorActionPreference = 'Stop'
# Run interactively from the repository root. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose build api
if ($LASTEXITCODE -ne 0) { throw "API build failed" }
docker compose up -d --wait db
if ($LASTEXITCODE -ne 0) { throw "Database startup failed" }
docker compose run --rm --no-deps api --server.port=0 --portfolio.reset-owner=true
if ($LASTEXITCODE -ne 0) { throw "Password reset failed" }

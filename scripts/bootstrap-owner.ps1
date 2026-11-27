$ErrorActionPreference = 'Stop'
# Run from the repository root in an interactive terminal. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose up -d --build --wait web
if ($LASTEXITCODE -ne 0) { throw "Web startup failed" }
docker compose exec web node scripts/owner.mjs create
if ($LASTEXITCODE -ne 0) { throw "Owner bootstrap failed" }

$ErrorActionPreference = 'Stop'
# Run interactively from the repository root. For production, set COMPOSE_FILE=compose.prod.yml.
docker compose up -d --build --wait web
if ($LASTEXITCODE -ne 0) { throw "Web startup failed" }
docker compose exec web node scripts/owner.mjs reset
if ($LASTEXITCODE -ne 0) { throw "Password reset failed" }

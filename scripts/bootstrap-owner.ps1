$ErrorActionPreference = 'Stop'
# Run from the repository root in an interactive terminal.
docker compose build api
if ($LASTEXITCODE -ne 0) { throw "API build failed" }
docker compose up -d --wait db
if ($LASTEXITCODE -ne 0) { throw "Database startup failed" }
docker compose run --rm --no-deps api --server.port=0 --portfolio.bootstrap=true
if ($LASTEXITCODE -ne 0) { throw "Owner bootstrap failed" }

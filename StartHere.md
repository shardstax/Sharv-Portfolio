# Portfolio: start here

A personal portfolio with a private Studio for editing content. One Next.js app serves the public site, the Studio and the `/api/v1` backend, with PostgreSQL for data.

## Run it locally

1. Install Docker Desktop.
2. Create `.env` from `.env.example` and set `DATABASE_PASSWORD` (add `OPENAI_API_KEY` for the AI features).
3. `docker compose up --build`. The site is at <http://localhost:3000>, the Studio at <http://localhost:3000/studio>.
4. First time only, create the Studio owner: `sh scripts/bootstrap-owner.sh` (or `scripts/bootstrap-owner.ps1`). Forgot the password: `scripts/reset-owner.sh`.

Database migrations apply automatically when the app starts. Uploaded media lives in `data/media` locally and in the `portfolio_media` volume in production.

## Where things are

| Path | What |
|---|---|
| `apps/web/src/app` | Pages: public site, `/projects`, `/studio`, and the API route `api/v1/[...path]` |
| `apps/web/src/server` | Backend: `router.ts` (all endpoints), `auth.ts` (sessions, CSRF, login limits), `validation.ts`, `services/*`, `migrations/*.sql` |
| `apps/web/src/components/site` | Public site components (hero trace, blueprint diagrams, project showcase, ⌘K menu, 30-second view, Ask box) |
| `apps/web/src/components` | Studio components |
| `apps/web/scripts/owner.mjs` | Create the owner or reset the password |
| `scripts/` | Owner bootstrap/reset, backup, restore, smoke test |

## AI features (optional, need `OPENAI_API_KEY`)

- **Repository blueprints:** in Studio → Projects, "Analyze repository" reads the project's public GitHub repo and drafts an architecture diagram, main flow and design decisions. Metrics are kept only when the exact number appears in the cited file. Nothing is public until you publish it. A nightly check (`BLUEPRINT_REFRESH_TIME`) prepares a new draft when the repo changes.
- **Ask about my work:** visitors ask questions answered only from published content, rate-limited per visitor and per day (`ASK_DAILY_LIMIT`).
- **Cover images:** generated in the project editor.

## Tests

From `apps/web`:

- `npm test`: unit tests.
- `API_BASE=http://localhost:3000 OWNER_EMAIL=… OWNER_PASSWORD=… DATABASE_URL=postgres://… npm test` also runs the API integration tests. Use a disposable database: the tests create content.
- `npm run lint` and `npm run typecheck`.

CI (`.github/workflows/checks.yml`) runs all of the above against a throwaway PostgreSQL.

## Production

`COMPOSE_FILE=compose.prod.yml docker compose up -d --build` runs PostgreSQL, the web app (heap capped by `WEB_HEAP_MB`) and Caddy for HTTPS on `SITE_ADDRESS`. Back up with `scripts/backup.sh` and restore with `scripts/restore.sh`.

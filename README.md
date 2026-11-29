# Portfolio

A personal portfolio with a private Studio for editing every part of it. One Next.js app serves the public site, the Studio (`/studio`) and the `/api/v1` backend, with PostgreSQL for data. All content lives in the database and is edited in Studio, so nothing personal is stored in this repository.

## Run it locally

1. Install Docker Desktop.
2. Create `.env` from `.env.example` and set `DATABASE_PASSWORD` (add `OPENAI_API_KEY` for the AI features).
3. `docker compose up --build`. The site is at <http://localhost:3000>, the Studio at <http://localhost:3000/studio>.
4. First time only, create the Studio owner: `sh scripts/bootstrap-owner.sh` (or `scripts/bootstrap-owner.ps1`). Forgot the password: `scripts/reset-owner.sh`.

Database migrations apply automatically when the app starts. Uploaded files are saved on disk, in `data/media` locally and in the `portfolio_media` Docker volume in production, under random names. Their details (original name, type, size, description) are stored in the `media_asset` table.

## Where things are

| Path                           | What                                                                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app`             | Pages: public site, `/projects`, `/studio`, and the API route `api/v1/[...path]`                                                  |
| `apps/web/src/server`          | Backend: `router.ts` (all endpoints), `auth.ts` (sessions, CSRF, login limits), `validation.ts`, `services/*`, `migrations/*.sql` |
| `apps/web/src/components/site` | Public site components (hero trace, blueprint diagrams, project showcase, ⌘K menu, 30-second view, Ask box)                       |
| `apps/web/src/components`      | Studio components                                                                                                                 |
| `apps/web/scripts/owner.mjs`   | Create the owner or reset the password                                                                                            |
| `scripts/`                     | Owner bootstrap/reset, backup, restore, smoke test                                                                                |

## AI features (optional, need `OPENAI_API_KEY`)

- **Repository blueprints:** in Studio → Projects, "Analyze repository" reads the project's public GitHub repo and drafts an architecture diagram, main flow and design decisions. Metrics are kept only when the exact number appears in the cited file. Nothing is public until you publish it. A nightly check (`BLUEPRINT_REFRESH_TIME`) prepares a new draft when the repo changes.
- **Ask about my work:** visitors ask questions answered only from published content, rate-limited per visitor and per day (`ASK_DAILY_LIMIT`).
- **Cover images:** generated in the project editor.

## Checks and tests

From `apps/web`:

- `npm run check`: typecheck, lint (no warnings allowed) and the formatting check, in one go.
- `npm run format`: format everything with Prettier. `npm run lint:fix` applies safe lint fixes.
- `npm test`: unit tests.
- `API_BASE=http://localhost:3000 OWNER_EMAIL=… OWNER_PASSWORD=… DATABASE_URL=postgres://… npm test` also runs the API integration tests. Use a disposable database: the tests create content.

CI (`.github/workflows/checks.yml`) runs the checks and all tests against a throwaway PostgreSQL.

## Production

`COMPOSE_FILE=compose.prod.yml docker compose up -d --build` runs PostgreSQL, the web app (heap capped by `WEB_HEAP_MB`) and Caddy for HTTPS on `SITE_ADDRESS`. Back up with `scripts/backup.sh` (database and uploaded files) and restore with `scripts/restore.sh`. Run the backup on a schedule and copy it off the server.

### Deploying an update

On the server, the repository is a git checkout of `main` (pulled with a read-only deploy key). Merge to `main`, then run on the server:

```sh
cd /opt/portfolio && bash scripts/deploy.sh
```

It backs up the database and uploads, pulls `main`, rebuilds, and waits for the health check. If the new version is not healthy it rolls back to the previous one; if the build fails the running site is left as it was. Server-only settings go in `.env` and an optional `compose.server.yml` overlay, neither of which is tracked.

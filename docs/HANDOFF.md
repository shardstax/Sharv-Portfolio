# Portfolio handoff (branch `refactor/portfolio`)

Context for anyone (or any assistant) picking this project up on another machine.

## Stack
- `apps/web`: Next.js 16 (App Router) + React 19 + TypeScript. The backend lives inside Next.js
  (`src/app/api/v1/[...path]/route.ts` → `src/server/router.ts`). No Spring Boot anymore.
- PostgreSQL 16 via the `postgres` package. Migrations: `src/server/migrations/00NN_*.sql`, applied
  automatically on first request (`src/server/db.ts`). Latest: `0014_analytics_and_messages.sql`.
- Local run: `docker compose up -d --build` (dev server on http://localhost:3000, DB on 15432).
  `compose.yml` runs `next dev` (slow first load); `apps/web/Dockerfile.prod` + `compose.prod.yml` is the
  production build (much faster, needs `SITE_ADDRESS` for Caddy).
- Secrets live only in `.env` (git-ignored). See `.env.example` for every setting.
- Studio (admin) at `/studio`. The owner login is in the DB, not in the repo. If it is lost, reset it with
  `apps/web/scripts/owner.mjs` or an SQL update of `admin_user` (bcrypt hash).

## Features (all content is dynamic, edited in Studio)
- Homepage: preloader (sliding tiles, only on a full load of `/`, skipped with reduced motion / quiet mode),
  three-beat landing animation, stepped project showcase, experience, skills, about, contact.
- Favicon: `src/app/icon.tsx` renders the owner's initials + accent colour from Studio.
- AI (OpenAI): blueprints from GitHub repos, "Ask AI" dialog (remembers the conversation, suggests
  follow-ups, copy button, cites sources), "Draft with AI" for case-study deep-dives.
- Resume: upload a PDF in Studio → Profile → Resume, publish. Served at `/resume` (`?download=1` saves it).
- Contact form → Studio → Messages (inbox, unread badge, archive, delete). Spam protection: hidden
  honeypot field, "complete message sent < 2.5 s after load" check, 3 messages / 10 min per IP, 50/day.
  Optional e-mail alerts via Resend (`RESEND_API_KEY`, `CONTACT_NOTIFY_TO`, `CONTACT_NOTIFY_FROM`).
  Settings: contact form on/off, optional "Book a call" link.
- Case-study "Architecture deep-dive": problem → constraints → design → trade-offs → results
  (`deepDive` on the project schema; editor `components/deep-dive-editor.tsx`).
- Projects page: technology filter chips (top 8 tags) + search; state in the URL (`?tech=&q=`).
- "View all projects" button by the Work heading and a full-width bar under the cards.
- Cookie-free analytics (`server/analytics-core.ts`, `server/services/insights.ts`, client beacon
  `components/site/analytics.tsx`): daily-rotating anonymous visitor hash, no IPs stored, bots / DNT /
  signed-in owner skipped. Studio → Analytics shows totals, daily chart, pages, projects, referrers,
  links, devices, recent AI questions.
- SEO: JSON-LD (Person, WebSite, ProfilePage, project + breadcrumbs), Open Graph, sitemap/robots that
  fall back to the request host when no canonical origin is set.
- Theme follows the device (live); choosing the non-device theme is remembered, choosing the device
  theme clears the override.
- Studio UI is deliberately plain: no animation or transitions (`src/app/studio.css`), grouped sidebar
  (Content / Insights / Site) with Sign out.

## Checks
- `cd apps/web && npm test` (unit), `npx tsc --noEmit`, `npx eslint src` — all clean at handoff.
- Playwright browser suites were run against dev and production builds (all features passing).
  Playwright's default headless user agent is ignored by analytics as a bot; use a normal UA when testing it.

## Notes / open items
- Still to do by the owner: upload the resume PDF and write/publish deep-dives for the real projects.
- Windows "Animation effects" off = `prefers-reduced-motion`, which skips the preloader and animations.
- Not done yet (on purpose, later): production deploy on the VPS (Contabo), DB backups, HTTPS via Caddy.
- Files use CRLF line endings on Windows; multi-line scripted edits should normalise line endings.

# NOIR / SIGNAL ? UI preview

UI-0 and UI-1: a Next.js public portfolio preview. No backend, authentication, CMS, publishing, or database is implemented yet.

```powershell
cd apps/web
npm install
npm run dev
```

Open http://localhost:3000. The frontend runs independently. `src/dev/preview-content.ts` contains temporary r?sum?-derived development fixtures behind `src/lib/content.ts`. Production deliberately returns an empty state until an API is integrated; the fixtures are not a CMS. Project artwork is abstract, not product screenshots. Journal and r?sum? are hidden.

Checks: `npm run lint`, `npm run typecheck`, `npm run build`. See `docs/visual-review.md`. After visual approval, complete the Spring Boot/PostgreSQL foundation and original Milestone 1.

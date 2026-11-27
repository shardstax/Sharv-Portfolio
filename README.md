# Sharv Dalal: portfolio

A personal portfolio with a private Studio for editing every part of it. One Next.js app serves the public site, the Studio (`/studio`) and the `/api/v1` backend, with PostgreSQL for data.

```sh
cp .env.example .env        # set DATABASE_PASSWORD (add OPENAI_API_KEY for the AI features)
docker compose up --build   # site on http://localhost:3000, Studio on http://localhost:3000/studio
```

Setup, the folder map and day-to-day tasks are in [`StartHere.md`](StartHere.md).

Checks (from `apps/web`): `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

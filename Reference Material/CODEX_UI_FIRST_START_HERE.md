# START HERE — UI-First Build Instructions for SHARV / NOIR SIGNAL

> **Purpose:** This file changes the **execution order** of the greenfield portfolio build so the owner can see, run, and approve the visual experience **before** investing heavily in the CMS/backend. It is designed to be attached to a **fresh Codex session** alongside `SHARV_PORTFOLIO_GREENFIELD_CODEX_SPEC.md` and **all four visual-reference images**.
>
> **Important:** This is an **addendum**, **not** a replacement for the master greenfield specification. You must read both documents. When they disagree **only about the first-session sequence**, follow this file. For all product, safety, security, database, architectural, publishing, and deployment requirements, the master specification still wins.
>
> **Project:** Sharv Dalal's fully dynamic portfolio and private Studio CMS; brand **NOIR / SIGNAL**.
>
> **Technology:** Next.js App Router + TypeScript + Tailwind CSS; Java + Spring Boot; PostgreSQL; production Docker Compose/Caddy on a Contabo VPS.

---

## 1. Primary instruction: let me inspect the website **first**

Your primary goal for **this first Codex run** is to produce a **beautiful, navigable, responsive preview of the public portfolio at `http://localhost:3000`** that faithfully interprets the four supplied image references. The initial preview is an actual web application made of real components, not a Figma-style static picture, screenshot, or HTML mock.

Do **not** use most of the session building Spring Security, database revision tables, media storage, deployment pipelines, CI workflows, or admin publishing before I can evaluate the UI. We will implement the real dynamic backend and admin functionality in subsequent sessions, following the master specification.

### Explicit sequencing override

The master specification currently requests **Milestone 0 + Milestone 1 (CMS end-to-end) in the first run**. For this new plan, replace that one instruction with:

1. **Milestone UI-0 — Fresh repository + runnable visual foundation.**
2. **Milestone UI-1 — Complete public visual preview + selected routes + optional dev-only Studio design preview.**
3. **STOP.** Show exactly how to run/inspect the UI and summarize missing integration work. **Do not automatically implement the original CMS Milestone 1.**
4. After the owner approves or requests revisions, **Milestone UI-2 — Visual corrections based on feedback** (as needed).
5. Then return to the original roadmap: finish foundation prerequisites as needed, implement secure original **Milestone 1** (real auth/profile draft/publish), and continue original **Milestones 2–6**. Reuse the approved frontend; do not rebuild it.

Do not rename original milestones in the master specification. Use the `UI-` prefix for this temporary, approval-first track.

---

## 2. Read and understand the inputs

**Attachments expected in the new Codex session:**

1. `SHARV_PORTFOLIO_GREENFIELD_CODEX_SPEC.md`: canonical requirements and detailed factual seed information.
2. **Four** visual reference images: supplied by the owner in the same chat. Identify them by *content*, not by filename/upload order.
3. This file: `CODEX_UI_FIRST_START_HERE.md`.

**Important:** Starting point is a completely empty repository. **Do not** assume an existing Next.js app, Spring Boot app, config, design assets, previous chat history, or previous Markdown file. Create the project from scratch. Do not search for or request an older specification.

### Reference image identification and role

| Visual reference, identified by content | What to reproduce | What not to copy blindly |
|---|---|---|
| Large **SHARV DALAL.** hero with subtle wave/mesh, lavender accents | Hero typography, navbar balance, intro spacing, CTA treatment, ambient technical background | Fake portfolio stats, labels, invented achievements |
| Large **Selected Work** with **AirStay** and **GeoSAR Drishti** | Showcase layout, project card rhythm, image proportions, borders, chips, CTA | Generated illustrations as if they are screenshots from real applications |
| Interactive-looking **Engineering Constellation** network | Dark diagram area, node styling, edges, highlighted state, details panel, visual legend | Unsupported connections, fake data |
| Multi-section full-page **portfolio overview** | Unified styling and section order: hero → work → experience → constellation → skills → about → optional journal → contact | Rigid collage presentation, fake job entries or blog posts |

The images are **visual references only**. Implement the site with semantic React components, CSS, and actual interactions. Do not display those reference images as the website or crop them to fake implemented sections.

---

## 3. What I want to inspect after this run

A complete, appealing **public homepage composition**, not just a navbar and hero.

Required preview elements:

1. **Sticky navigation** with `SD.` monogram, Work, Experience, Constellation, Skills, About, Contact, and mobile menu. Journal link must be hidden by default.
2. **Hero**: editorial two-line `SHARV` / `DALAL.` treatment, purple period, role/location eyebrow, tagline `Building the systems behind the experience.`, short honest introduction, Explore My Work CTA, and résumé CTA **only if there is an actual file available**. Premium restrained wave/mesh on right.
3. **Selected Work**: **AirStay** and **GeoSAR Drishti**, generously sized feature cards inspired by reference images. Use clean non-deceptive abstract project visuals if no genuine screenshots are supplied. Show real technologies and short descriptions based on the master spec.
4. **Experience**: elegant timeline for actual **Software Engineer at Pinnove**, November 2024–Present, with a few factual concise achievements. No fabricated employers or roles.
5. **Engineering Constellation**: visually convincing **2D relationship graph** with actual project/skill relationships from the master spec. Click/tap a node, highlight linked nodes/edges and update a details panel. For mobile, use an accessible list/details interpretation. It can use **dev-only fixture data** in this phase; persistent relationships come later. The interactions should work in preview.
6. **Skills**: grouped backend, data/infrastructure, frontend, testing/delivery technologies; no made-up ratings, percent bars, or stars.
7. **About + Education**: editorial layout with authentic short bio, tasteful `SD.`/abstract artwork if no real photograph; actual education details. Do not invent hobbies or portraits.
8. **Engineering Journal**: **disabled and absent** in default public preview, because there are no authentic published posts. You may create an isolated **development-only preview component** to evaluate the eventual article-card style, but never present fake published journal posts on the live preview home.
9. **Contact + Footer**: functioning mailto, GitHub, LinkedIn from the master spec, attractive full-width ending, no unnecessary contact form. Do not expose a phone number by default.
10. **Polished project detail**: `/projects/air-stay` and `/projects/geosar-drishti` (slugs follow canonical spec if different). Show genuine résumé-supported case-study content, restrained article formatting, technical tags, honest fallback art, and link buttons. Other unimplemented slugs should return a proper 404 in preview.
11. **Branded not-found state** and appropriate empty fallbacks where needed.
12. **Optional:** an admin **visual shell preview only** on a **development-only route** such as `/__design/studio` so I can comment on sidebar/forms/card styling. This route must be excluded from production builds or return 404 outside `development`. **Do not** implement a fake, publicly accessible admin dashboard or claim it is secure/functional.

**Do not stop after only implementing the hero.** The goal is a cohesive full-scroll homepage that lets me judge the entire design. Prioritize this over backend scope in the first session.

---

## 4. Visual direction — detailed art direction

**Brand:** NOIR / SIGNAL — **90% minimal, 10% futuristic engineering**.

### Design tokens

| Role | Baseline |
|---|---|
| Page background | `#090B0F` |
| Card/surface | `#14171E` |
| Raised surface | `#1A1D26` |
| Borders | `#252936` |
| Main text | `#F4F4F5` |
| Secondary text | `#9A9BAA` |
| Accent | `#A78BFA` muted lavender |
| Secondary accent | `#75DCCB` (very sparing) |
| Typography | Geist Sans + Geist Mono, with practical fallbacks |
| Desktop content container | Around 1200px, with responsive gutters |
| Cards | Gentle 12–16px radii, thin borders, subtle hover treatment |

### Composition details

- Use a bold name treatment in the hero, with **strong type hierarchy** and intentional negative space. Avoid a generic centered template hero.
- Navbar: small `SD.` wordmark, restrained nav links, possibly small contact CTA. Sticky and quiet; do not cover content.
- Hero artwork: low-contrast violet particle-wave / engineering mesh / curved orbital grid. Prefer lightweight SVG/CSS. **No Three.js, giant canvas simulation, or heavy dependencies.**
- Keep the rhythm of generous sections and meaningful content contrast: dark background, slightly lighter projects, thin dividers, occasional technical meta labels.
- Work cards: clear hierarchy between title, summary, tags, media, and detail CTA. Visually resemble the attached Selected Work reference, not standard equal-height SaaS tiles.
- Constellation: subtle node glows, visible edges, small chip/label treatment, elegant selection panel. Avoid a chaotic “hacker screen.”
- Experience: clean vertical timeline, not crowded corporate cards.
- Skills: manageable groups; curated highlights rather than an endless chip wall.
- About: readable long-form measure and an abstract monogram, no synthetic headshot.
- Footer: memorable closing headline `Let's build something that matters.` with a minimal contact action.
- Use hover/focus states, quiet transitions, soft section reveals. Do not hijack scrolling, add a custom cursor, or use excessive parallax.
- Respect reduced-motion preferences and keyboard operation.
- Responsive must be designed intentionally, not merely scale everything down.

### Fidelity hierarchy

1. Faithful overall **layout, type scale, proportion, color, spacing**, and visual hierarchy to the attached images.
2. Functionality, contrast, accessibility, performance, and proper responsive behavior.
3. Subtle animations as polish.

If a visual-reference detail conflicts with real content or accessibility, preserve correctness and interpret the aesthetic rather than copying an impossible element.

---

## 5. Data strategy for **preview only** — avoid future hardcoding

The final site must be entirely data-driven. For this UI approval phase, it is **permitted to use temporary development fixtures** as long as they are architected for easy replacement by Spring Boot APIs.

### Required pattern

- Create a **typed content model** matching the eventual backend shapes wherever feasible: `Profile`, `SiteConfig`, `ProjectSummary`, `ProjectDetail`, `ExperienceEntry`, `SkillCategory`, `ConstellationGraph`, `EducationEntry`, `ContactLinks`.
- Put temporary fixture data in one clearly named **development-preview location**, for example `apps/web/src/dev/preview-content.ts`. Do **not** scatter Sharv's name, project arrays, or experience entries across UI components.
- Create a small repository/service boundary or functions such as `getPublicPortfolioData()`, `getFeaturedProjects()`, `getProjectBySlug()`, and `getConstellationGraph()` with clear interfaces. The UI should only depend on these interfaces, not on the fixture module.
- Clearly document the preview data source in the code and README, such as `DEV_PREVIEW_CONTENT`. It is **not** a production CMS. Do not claim publishing works.
- **Production must not silently fall back to fixtures.** When real API integration arrives, remove preview fixture imports from public production routes, or strictly isolate them in a development-only experience. Missing production data must produce a safe empty/error state, never fake content.
- For preview, the fixtures can be static and local. **Do not** create insecure fake login/auth, write an open admin mutation endpoint, or simulate publishing as if real.
- Do not populate public pages with placeholder blog entries. Journal stays disabled when no published articles exist.
- Use actual links/claims from the canonical spec, not generated facts from image mockups.

### Real initial content (minimal reminders)

- Name: **Sharv Dalal**; role: **Backend Software Engineer**; location: **Nagpur, India**.
- Hero tagline: **Building the systems behind the experience.**
- Employer: **Pinnove**, Software Engineer, **Nov 2024–Present**.
- Featured projects: **AirStay** and **GeoSAR Drishti**.
- AirStay: Java/Spring Boot, React/TypeScript, PostgreSQL, Redis, Kafka, Spring AI; concurrent bookings, idempotent payments, transactional outbox, local search benchmark.
- GeoSAR Drishti: Python, FastAPI, React, NASA–ISRO NISAR radar data; flood analysis, HDF5 streaming, careful LLM-based summaries.
- Education: **D.Y. Patil College of Engineering, Pune**; B.E. Electronics and Telecommunication, Aug 2020–Jun 2024.
- Use the canonical spec's actual social links, email address, supported technical details, and any verified numbers. **Do not invent additional projects or jobs.**

Avoid adding unverified counters like `5+ years`, `30+ projects`, live status indicators, testimonials, reviews, or invented performance statistics to fill empty spaces.

---

## 6. Technical foundation for the first pass

Prefer a clean **monorepo** consistent with the canonical spec:

```text
/
├── SPEC.md                         # canonical greenfield spec (copy)
├── CODEX_UI_FIRST_START_HERE.md    # this execution-order addendum
├── README.md
├── .gitignore
├── .env.example
├── apps/
│   └── web/                        # Next.js App Router + TS + Tailwind
├── services/
│   └── api/                        # Spring Boot foundation if feasible within UI-0
├── infra/                          # compose/Caddy placeholders or dev files as appropriate
└── docs/
    └── visual-review.md           # preview instructions + checklist
```

**Follow the canonical repository structure if its exact names differ.** Avoid making competing top-level layouts solely because this is an addendum.

### UI-0 scope (foundation)

1. Scaffold Next.js + TypeScript + Tailwind CSS with strict typing and App Router.
2. Install only justified UI dependencies. Consider Motion for select transitions and Lucide icons if they materially help.
3. Load fonts properly with fallbacks, theme tokens in one place, root layout, metadata basics.
4. Establish shared primitives: `Container`, `SectionHeading`, `Button`, `Badge`, `Nav`, `SectionReveal` (only if useful), `ProjectCard`, `SkillChip`.
5. Set up minimal lint/type-check/build commands, working README, `.gitignore`.
6. Create Spring Boot skeleton, API health endpoint, PostgreSQL and Flyway dev wiring **if quick**, but **do not let backend setup consume the first visual-review session**. If not complete, record this as unfinished foundation work before original Milestone 1; do not falsely claim full stack ready.
7. Ensure frontend can launch **independently** for visual review, even without API/DB running. Example local command: `cd apps/web && npm install && npm run dev` (adapt to actual package manager and file layout).

### UI-1 scope (full visual preview)

1. Implement all **public homepage sections** described in §3 of this addendum.
2. Implement the two project detail preview routes.
3. Make navigation and anchor links functional, with mobile drawer.
4. Implement graph node selection/details and mobile accessible fallback.
5. Ensure true content is centralized in typed preview fixtures.
6. Test production build of frontend, type-check, lint; write smoke/component tests if feasible.
7. Run/inspect the app visually using the tools available to Codex; take **screenshots at desktop and mobile viewport widths if browser tooling is available**. If browser screenshot tooling is unavailable, do not claim visual inspection.
8. Compare rendered UI against the images and fix obvious layout/contrast problems.
9. Verify journal link/section is absent by default; no public `/studio` nav links.
10. Write `docs/visual-review.md` with **exact commands and URLs** to review the site.

**Do not implement original database-backed `Profile` publishing, authentication, or production deployment during UI-1 unless I explicitly ask.** A true design preview takes priority.

---

## 7. Routes and preview interactions

| Route | First-pass expected behavior |
|---|---|
| `/` | Full polished home with all currently meaningful sections |
| `/projects` | Clean project listing or redirect/anchor strategy consistent with master spec; prefer actual listing |
| `/projects/air-stay` | Attractive, factual project case study preview |
| `/projects/geosar-drishti` | Attractive, factual project case study preview |
| `/journal` | Proper 404 / unavailable behavior when journal disabled; do not seed fake published posts |
| `/studio` | **Do not expose a working insecure admin route**; real login/Studio comes in original Milestone 1 |
| `/__design/studio` (optional) | **Development only**, clearly labelled *design preview*, no auth claims, no persisted edits; 404 in production |
| Other unknown routes | Branded 404 |

### Mandatory working interactions

- Navbar Work/Experience/Constellation/Skills/About/Contact anchors actually scroll to matching sections.
- Mobile menu opens, closes, and supports keyboard navigation.
- Project cards open the correct case-study pages.
- Resume button appears **only** if an actual downloadable résumé asset is included and correctly served; no dead links.
- Contact links function.
- Constellation nodes can be selected with mouse and keyboard; details panel updates.
- Avoid a button that looks clickable but does nothing; if a future action is not implemented, omit it rather than fake it.

---

## 8. Visual review and explicit approval gate

The owner wants to evaluate aesthetics **before** backend investment. Treat approval as a genuine checkpoint.

### Viewport checks

Review, at minimum, widths close to:

- **1440px** — desktop visual composition
- **1024px** — laptop/tablet landscape
- **768px** — tablet
- **390px** — common mobile
- **320px** — narrow mobile overflow check

Test for:

- No horizontal scrolling or clipped name text.
- Clear typography and correct multi-line name wrapping.
- Visible project cards and media aspect ratios.
- No white flashes from unthemed areas.
- Clean mobile navigation and keyboard focus.
- Constellation readable/usable on mobile without requiring precision dragging.
- Section headings, nav targets, and footer are coherent.
- No layout shift caused by image sizing or fonts where avoidable.
- Accessible contrast and reduced-motion fallback.

### What to show the owner at the end of the first run

Provide a **short** report with:

1. **What was actually implemented** (not future promises).
2. **How to start it** — verified terminal command(s) and URL(s), e.g. `http://localhost:3000`.
3. **What to review**: hero, cards, timeline, constellation, skills, About, contact, project detail, mobile.
4. **What remains temporary**: dev fixture content, no authenticated CMS/publish flow yet, any UI placeholders.
5. **What checks passed or failed** (accurate commands/results).
6. **Visual differences** from the four references that should be reviewed (only meaningful ones).
7. **Next recommended step:** collect the owner's visual feedback, then move toward original Milestone 1.

**STOP after UI-1. Do not silently start implementing auth/backend/CMS while I am meant to review the design.** In a later Codex turn, make requested aesthetic changes first.

---

## 9. Subsequent roadmap after approval (not for first run)

After owner approval, preserve the frontend architecture and replace preview data with authenticated/public API-backed data using the original specification:

| Follow-up | Work | Acceptance |
|---|---|---|
| Original Milestone 0 remainder | Finish Spring Boot, PostgreSQL, Flyway, Compose dev environment, migrations prerequisites | Reproducible full-stack boot |
| Original Milestone 1 | Secure owner email/password, Session/CSRF, Profile/SiteConfig typed revisions, admin login/editor, draft/preview/publish, public cache invalidation | Admin changes public hero **only after publish**, without redeploy |
| Original Milestone 2 | Projects/media/revisions APIs, project Studio editor, media privacy, published case studies | Add/edit/publish projects entirely from Studio |
| Original Milestone 3 | Experience/skills/education editors, section order and feature toggles | All major content fully dynamic |
| Original Milestone 4 | Constellation data from *published* entity relationships and optional section controls | Graph updates from CMS publishing; no frontend hardcoded data |
| Original Milestone 5 | Real optional Journal + final UI, SEO and accessibility polish | Journal absent until enabled and genuine posts published |
| Original Milestone 6 | Production security/QA, Contabo Docker/Caddy, TLS, backups, restore/CI | Ready for domain launch |

**Real security cannot be postponed past implementing actual admin features.** Never use dev-only fake login as a shortcut when original Milestone 1 begins.

---

## 10. Anti-patterns — do not do these

- Do not implement an impressive hero while the rest of the homepage is a blank page.
- Do not use the four concept images as whole-page bitmaps.
- Do not fabricate screenshots or claim decorative images are genuine product screenshots.
- Do not build an open admin dashboard just because owner wants to preview admin styling.
- Do not hardcode personal or project strings in each component. Centralized, typed dev fixtures are temporary only.
- Do not spend most first-session tokens on Docker/Caddy/CI/DB/auth when the owner asked to review the UI early.
- Do not add AI chatbot, Follow the Request, Performance Lab, project-specific playgrounds, fake counters, unnecessary Redis, WebGL, or Kubernetes.
- Do not publish fabricated journal articles to fill unused section space.
- Do not add huge animation packages for one decorative effect.
- Do not postpone responsive work until after backend integration.
- Do not claim backend integration, publishing, authentication, production readiness, or visual screenshot verification when not actually done.
- Do not produce verbose explanations instead of implementing the code.

---

## 11. First Codex session — exact execution request

> **Start a completely new project from an empty repository.** Read `SHARV_PORTFOLIO_GREENFIELD_CODEX_SPEC.md` and `CODEX_UI_FIRST_START_HERE.md` completely, and inspect the **four attached design reference images**. Treat the greenfield specification as the product/architecture source of truth and the UI-first file as the **override for first-session implementation order**.
>
> **Implement UI-0 and UI-1 only.** I want to **see and judge the full portfolio UI at `http://localhost:3000` before implementing the actual CMS/auth/database publishing flow**. Build the complete polished NOIR / SIGNAL public homepage, responsive navigation, real-content-derived project showcases, experience, skills, About/education, working interactive constellation preview, contact/footer, and two project case-study routes. Use centralized typed **development-only** fixtures behind a clean data-access interface, with no invented achievements or published journal entries. Keep Journal hidden. Create only an optional development-only Studio visual mock, **not** an insecure admin.
>
> Inspect the reference images as design targets. Follow dark colors, oversized Sharv Dalal typography, card proportions, tasteful motion and mobile behavior. Run type-check/build and any feasible tests. Inspect desktop/mobile screenshots if browser tooling is available. Provide exact working local launch commands, URLs, what is temporary, tests completed, and a brief list of visual-review checkpoints.
>
> **Stop at the visual-approval gate after UI-1.** Do not start real authentication, database revisions, publishing, or deployment until I review and approve the UI. Keep your report brief, avoid unnecessary dependencies, and conserve tokens.

---

**End of UI-first execution addendum.**

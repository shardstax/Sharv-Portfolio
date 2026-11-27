# SHARV / NOIR SIGNAL — Greenfield Portfolio Product Specification

> **A complete, standalone implementation brief for a brand-new Codex session and an empty repository.**
>
> **Owner:** Sharv Dalal  
> **Product:** Personal portfolio + private content management studio  
> **Design:** NOIR / SIGNAL — premium dark minimalism with subtle engineering motifs  
> **Architecture:** Next.js + TypeScript, Java + Spring Boot, PostgreSQL  
> **Deployment:** Self-hosted on an existing Contabo VPS, Docker Compose, Caddy, future custom domain  
> **Status:** Build from scratch. No prior repository, previous Markdown, API, assets, or code is assumed.

---

## 0. Codex: read this before writing any code

You are the **lead engineer and product designer** for this project. Build a high-quality, responsive, content-managed personal portfolio **from an empty repository**. The user will attach **four design-reference images in the same Codex conversation**. Inspect all four images directly. Their job is to guide visual style and composition; this file contains all the functional and technical requirements.

**Do not ask the user for the older master specification. There is none for this task. Do not look for an existing app or try to migrate an old codebase. Start from zero.**

The goal is an appealing portfolio first and a credible engineering project second. It must be *simple to use and maintain* even though it has a high-quality backend and private admin studio. Do not add complexity for its own sake.

### Working agreement

1. Read this document fully and inspect all **four** reference images before designing.
2. Create a fresh repository layout, backend, frontend, database migrations, dev environment, and documentation.
3. Follow the **build milestones** at the end. **For the first Codex run, implement only Milestone 0 and Milestone 1**, test them, report results briefly, and stop. Do not burn tokens attempting the whole product at once.
4. After each milestone, ensure the repository remains runnable and tests for that milestone pass.
5. Treat this file as the **source of truth**. If an ambiguity is non-blocking, choose the simplest secure option, document it briefly, and proceed. Do not ask for details that can be environment variables (domain, VPS IP, final admin email, photographs).
6. **Do not fabricate** projects, employers, screenshots, testimonials, site usage counts, live metrics, journal posts, or professional achievements.
7. Optimize for **maintainability, security, coherent design, and low operating cost**, not maximal framework count.
8. In Codex responses, keep commentary and completion reports short. The code, tests, and documented configuration are the deliverables.

### Definition of complete product

A visitor can load the public portfolio, explore actual projects and experience, browse the interactive constellation, read published journal posts if any exist, download the uploaded résumé, and contact the owner. The owner can visit a discreet `/studio` URL, log in with an email and password, edit **all personal content**, manage projects/experience/skills/education/journal/media, preview drafts, publish/unpublish, reorder sections, and toggle optional features. Changes reach the public site without editing source code or redeploying containers. The product can run securely on a Contabo VPS with HTTPS and backups.

---

## 1. Scope and guiding decisions

### 1.1 Confirmed decisions

| Area | Requirement |
|---|---|
| Starting point | **Completely new greenfield application**; no old project dependencies |
| Public visual style | Dark, premium, aesthetic, minimalist; refined futuristic details |
| Brand concept | **NOIR / SIGNAL** |
| Frontend | **Next.js App Router + TypeScript + Tailwind CSS** |
| Backend | **Java + Spring Boot REST API** |
| Database | **PostgreSQL** |
| Admin login | **Email/password**, single owner initially |
| Admin URL | **`/studio`**; intentionally absent from public navigation |
| Hosting | Existing **Contabo VPS**; Docker Compose + Caddy; custom domain later |
| Content | Database-driven: **name, hero, projects, skills, experiences, education, links, imagery, résumé, SEO, section order, features** |
| Draft workflow | Draft → preview → publish/unpublish; public never sees drafts |
| Constellation | **Yes**, dynamic relationships and accessible fallback |
| Engineering Journal | **Yes, optional**; hide entirely when disabled or empty |
| Redis | **No for v1**, unless measured need later |
| Cost philosophy | Prefer free/open-source libraries, no paid external API dependencies |

### 1.2 Explicitly out of scope

**Do not implement** any of these unless asked in a later milestone:

- “Follow the Request” simulator.
- Performance Lab or artificial benchmark dashboard.
- Project-specific interactive playgrounds/simulators.
- AI chatbot / “Ask My Portfolio.”
- Fake real-time uptime, latency, API counts, performance statistics, testimonials, or visitors.
- Fake journal posts, jobs, projects, interests, or photos.
- 3D engine, heavy WebGL scene, giant floating particle effects, intrusive custom cursor, scroll hijacking, or autoplay media.
- Generic drag-and-drop page-builder/CMS for arbitrary page composition.
- Public account sign-up, multiple visitor profiles, social login, or comment system.
- Microservices, Kafka, Redis, Elasticsearch, Kubernetes, message brokers, and other infrastructure unnecessary for the portfolio itself.
- Publicly discoverable admin link. Hiding the link is for discretion **not** authorization.
- A complicated public contact form for v1 (mailto and external links suffice).

### 1.3 Non-negotiable product principles

- **Editable content, stable software:** Content and a bounded set of layout/style settings live in the database; component behavior and site architecture live in code. “Fully dynamic” does **not** mean building an arbitrary visual page editor.
- **No empty/stale sections:** Optional sections disappear if disabled. Journal disappears also when it has zero published posts. Do not print “Coming soon” by default.
- **Honest content:** A visual concept may depict a beautiful demo or synthetic statistic; never promote such content as actual personal experience or live product performance.
- **Accessible and fast:** The site must remain impressive without animations; provide keyboard navigation, mobile layouts, and reduced-motion support.
- **No deployment for content edits:** Publishing in Studio must refresh the public pages through a secure revalidation flow and a fallback TTL.
- **One owner:** Simplify roles/permissions for v1 but implement real authentication and server-side access checks.
- **Source-controlled code, data-controlled identity:** The initial identity can be seeded, but page components must never contain hardcoded personal/project records.

---

## 2. How to use the four attached design references

The user will paste four reference images into the Codex conversation. They are **visual references**, not production assets. Identify them by their **contents** rather than assuming upload order or exact filenames.

| Recognize image by… | Use it for… | Do not copy… |
|---|---|---|
| **Large “SHARV DALAL.” hero** and a fine lavender particle-wave illustration | Hero layout, oversized typography, premium navy-black background, CTA scale, technical eyebrow label and nav | Numbers like “5+ projects” unless independently verified; do not use full image as the actual homepage |
| **Selected Work** showing generous horizontal AirStay and GeoSAR Drishti cards | Project card geometry, image proportions, metadata chips, spacing, lavender links, dark surface borders | Generated product screenshots as if authentic; use genuine uploads or clearly abstract placeholders |
| **Engineering Constellation** network of skill/project nodes and a detail pane | Interactive graph visual design, selected state, link lines, labels, legend, side panel | Any fabricated project relationships or graphical data |
| **Long/full-site composition** containing hero, work, experience, constellation, skills, about, journal, contact | Overall design language, section rhythm, typography consistency, layout continuity | Imaginary internship, blog articles, geographical claims or arbitrary performance values |

### 2.1 Priority when references disagree

1. Correctness, accessibility, data integrity, and this document’s functionality.
2. Overall aesthetic and component style from the four images.
3. Best responsive interpretation of those visuals.

Use consistent visual DNA; **do not** reproduce a collage as three rigid columns on a normal desktop page. The real website should have a sensible full-width vertical scroll and coherent sections.

### 2.2 Visual fidelity checklist

- Near-black background, subtle decorative grid; not a cyberpunk dashboard.
- Very large, bold name on the left with a single lavender period.
- Fine grain, discreet arcs/crosshairs, one controlled particle/signal-wave accent.
- Large editorial project showcase cards with actual UI, not image-only cards.
- Soft, thin borders; faint purple hover emphasis; minimal shadows.
- Constellation has beautiful interaction but still looks like part of the same site.
- Spacious headings and subdued uppercase section labels.
- Excellent mobile layout (not a shrunk desktop screenshot).

---

## 3. Brand, aesthetic, and design system

### 3.1 Visual identity

**Brand treatment:** Display name initially **Sharv Dalal**. Oversized hero line break: `SHARV` / `DALAL.` with the final dot lavender. Header mark defaults to initials + dot: **SD.** Derive the mark from editable profile data or allow an explicit `monogram_override`. Never hardcode `SD` once the CMS exists.

**Tone:** Precise, confident, technically credible, human. Avoid phrases like “world-class 10x ninja”, fake product KPIs, vague grandiosity, or over-selling experience.

**Design recipe:** **90% restrained minimalism / 10% imaginative engineering texture**. The website should feel like a carefully designed digital product.

### 3.2 Color tokens

```css
:root {
  --background: #090B0F;
  --surface: #14171E;
  --surface-elevated: #1A1D26;
  --border: #252936;
  --border-hover: #49405F;
  --text-primary: #F4F4F5;
  --text-secondary: #9A9BAA;
  --text-muted: #777B8A;
  --accent: #A78BFA;
  --accent-soft: rgba(167,139,250,.12);
  --accent-secondary: #75DCCB;
  --danger: #F08A92;
  --success: #75DCCB;
  --focus: #BFA7FF;
}
```

Set accessible text contrast against dark backgrounds. Accent-colored text on dark surfaces needs verification. Keep background layers restrained. Design tokens should feed Tailwind theme utilities and CSS variables; a small number of admin-editable appearance presets may override accent and surface tint without permitting broken combinations.

### 3.3 Typography and layout

- **Fonts:** Geist Sans for main text; Geist Mono for technical labels, code and metadata. Host fonts locally as bundled assets or through build-time provisioning; no runtime dependence on a third-party fonts endpoint.
- **Hero name:** Large, tightly tracked, responsive using `clamp()`; approximately 96–132px on big desktops, scaling down naturally.
- **Section headings:** Approximately 40–64px desktop; compact mobile variants.
- **Body:** 15–17px with comfortable line height; clear contrast.
- **Labels:** Small uppercase mono with restrained tracking, not every piece of text uppercase.
- **Container:** Approximately 1200px max-width, responsive side gutters.
- **Section spacing:** 96–150px desktop; smaller on mobile.
- **Cards:** 12–16px radius, 1px fine borders, restrained shadow and hover glow.
- **Buttons:** Lavender primary filled; bordered secondary; 44px minimum interactive tap target.
- **Images:** Object-fit cover, responsive image sizes, alt text, low layout shift.

### 3.4 Motion

- Hero text stagger: understated and quick; never block user input.
- Section entrance: small translation/fade only if visible and respectful of reduced motion.
- Project card: slightly lift or image scale ~1.02, fine border transition.
- Links and nav: clear underline/arrow movement.
- Graph: subtle link/node selection; avoid constantly simulated movement.
- Transitions around 150–350ms, purposeful easing.
- `prefers-reduced-motion: reduce`: remove cosmetic motion, retain working controls.
- Do not use autoplay music, video backgrounds, giant scroll-snap sequences, or custom cursor effects.

### 3.5 Responsive requirements

Design mobile **independently**, not by simply reducing all pixel sizes. At widths roughly 320, 375, 768, 1024, and 1440px ensure no horizontal overflow. Reflow name, hero illustration, cards, timeline, skill groups, journal grid. Mobile nav collapses into a proper accessible menu. The Constellation uses a simplified interactive list/details view on small screens.

---

## 4. Public information architecture

### 4.1 Routes

| Route | Purpose |
|---|---|
| `/` | Homepage, sections sourced from published configuration |
| `/projects` | Published projects index; optional but recommended |
| `/projects/[slug]` | Published project case study |
| `/journal` | Published article index **only when feature enabled and ≥1 published post** |
| `/journal/[slug]` | Published article; return 404 when disabled/unpublished |
| `/studio` | Protected admin shell; redirect/login flow when unauthenticated |
| `/studio/login` | Discreet login page; no public navigation link |
| `/studio/...` | Admin editor screens |
| `/robots.txt`, `/sitemap.xml` | Dynamic crawl directives + published page discovery |
| `/_not-found` / Next not-found | Branded 404, no sensitive details |

### 4.2 Homepage section order (admin-reorderable)

Default order: **Hero → Selected Work → Experience → Engineering Constellation → Skills → About/Education → Journal (optional) → Contact**. The exact order and per-section visibility must come from published `site_config` data. Hero and Contact should ordinarily remain available; keep a safe fallback against removing all public contact information. Editors can change section labels/headings and reorder through admin, using known component types.

### 4.3 Navigation

Default visible items: Work, Experience, Skills, Constellation, About, Contact; Journal only if on and populated. Logo at left, compact links center/right, optional **Get in Touch** CTA. Sticky header with very light translucency after scrolling. Current section active state, keyboard/tab behavior, smooth anchor scrolling with reduced-motion fallback. On mobile use a collapsible dialog/drawer with focus trapping, ESC close, and proper ARIA labels. Only render nav targets whose sections are actually visible.

**Never** put Studio/login links in header, footer, public sitemap, JSON-LD, or public component content. This does not replace authentication.

---

## 5. Public page-by-page design and behavior

### 5.1 Hero / identity

**Eyebrow (editable):** `BACKEND SOFTWARE ENGINEER / NAGPUR, INDIA`  
**Title (editable data):** `Sharv Dalal` rendered on two lines in bold capitals, accent period  
**Tagline (editable):** `Building the systems behind the experience.`  
**Supporting copy (editable):** `Backend software engineer working on reliable APIs, distributed systems, payments, and real-world products.`

Buttons: **Explore My Work** (anchor to work) and **Download Résumé** (only if an actual file exists and is public). The hero illustration: a low-contrast violet technical wave or fine particle mesh to the right, built with inexpensive SVG/CSS/Canvas where justified; provide a static visual fallback. Optional small technology ticker derived from selected published skills, not constants. Do not invent “open to work” status, project counts, uptime, requests/sec, or years of experience; enable any such field only as explicitly configured and supported by real data.

### 5.2 Selected Work / projects

**Label:** `SELECTED WORK`  
**Heading:** `Projects that solve real problems.`  
**Supporting:** `A few of the things I've built — from booking systems to geospatial intelligence.`

Use generously spaced **horizontal featured cards** inspired by references. Each card: sequence number, project name, summary, wide preview image or deliberately abstract graphic, stack chips, link to case study, optional demo and GitHub actions. Alternate layouts only where it improves rhythm. The preview should use uploaded real media; do **not** use image-generation design concepts as evidence of how AirStay/GeoSAR actually look.

Sort by manual `sort_order`, then stable tie-break; homepage only featured published projects (configurable max). `/projects` supports all published projects with clean category/skill filtering if cheap to implement. No hardcoded 2-project limit. Do not let an empty image break a card: a tasteful gradient/monogram fallback is allowed and should not look like a fake screenshot.

#### Project detail

`/projects/[slug]` is driven by published structured content and can contain:

- Title, hero media, one-sentence summary and role.
- Problem/context and what the owner personally did.
- Architecture summary (optional image or plain text).
- Design decisions and tradeoffs.
- Implementation notes and challenges.
- Real outcomes or measurements with context; no unverified numbers.
- Media gallery (optional), technologies, source repository, optional working demo URL.
- Related projects computed from explicit skills or curated links.

Support a **modest typed block editor / sanitized Markdown** for narrative, not an arbitrary page builder. Hide empty blocks. Reserve good space and readable line length for technical prose. External links open safely and are valid URLs.

### 5.3 Experience

**Label:** `EXPERIENCE`  
**Heading:** `Where I've made an impact.`

Elegant vertical timeline. Each entry displays title, organization, location, start/end dates (`Present` when current), concise summary, optionally 3 achievements with “show more” for rest. Use data from actual experience; **do not invent an internship** from a generated visual reference. Sorting configurable with sensible date fallback. Dates must be valid and localized; avoid wrong durations. Keep summaries comprehensible without an engineering degree.

### 5.4 Engineering Constellation — signature interactive feature

**Label:** `ENGINEERING CONSTELLATION`  
**Heading:** `Everything connects.`  
**Supporting:** `The technologies I use, the things I've built, and the problems I've solved.`

Build a **2D interactive knowledge graph** of published items, backed by real relationships, not a manually hardcoded frontend demo:

- Types: `PROJECT`, `SKILL`, optionally `EXPERIENCE` (education optional later).
- Edges connect projects to technologies actually used, and experience to technologies explicitly confirmed.
- Initially link AirStay to its recorded stack; GeoSAR to its actual stack; Pinnove experience only to technologies supported by the résumé.
- On click/tap of a node: highlight it and its actual neighbors, dim unrelated nodes, update a detail card with title/summary/type/related items and context-aware navigation.
- Graph supports modest pan/zoom, reset, keyboard selection, screen-reader explanation, and a node-type legend.
- Provide deterministic initial positions and a stable layout; avoid constant force jitter, expensive physics, or a WebGL dependency.
- Consider React Flow (`@xyflow/react`) only if it materially simplifies accessible pan/zoom/select; simple SVG + an accessible companion list is also acceptable.
- Mobile: replace complex network with searchable/filterable relationship list and expandable detail panel.
- If feature disabled: no section, nav entry, or public graph endpoint output.

**Source of graph truth:** Relationships are recorded in project/experience **published revisions** as stable skill IDs. Public graph is materialized/computed from those revisions plus published skill records. Draft changes must not leak into graph until publish. Removing/unpublishing a skill must not cause dangling public nodes; skip invalid edges and surface edit warnings in Studio.

### 5.5 Skills

**Label:** `SKILLS`  
**Heading:** `Tools of the trade.`

Category groups such as Core Backend, Data & Infrastructure, Frontend, Testing & Delivery; arranged in clean cards, rows, or chip clusters. Logo icons only if trustworthy and not overwhelming; readable text is primary. No “expert 95%” sliders, star ratings, or arbitrary skill grades. Published skills can link to matching constellation selections or project filters. Admin owns categories, membership, ordering, active visibility and highlighted hero skills.

### 5.6 About and education

**Label:** `ABOUT`  
**Heading:** `A little beyond the code.`

Editorial 2-column prose and optional genuine portrait; fallback is a quiet `SD.` abstract block. Intro highlights work in backend systems, lending/ERP, payment workflows, and interest in reliable products. Education shown elegantly inside About unless content density later justifies a separate section. No fictional personal stories or hobbies. All text editable.

### 5.7 Engineering Journal — optional

**Label:** `ENGINEERING JOURNAL`  
**Heading:** `Notes from the backend.`

A subtle list/grid of published articles with title, excerpt, category, cover (optional), publication date and computed reading time. The owner may **never** publish anything: the site must look complete without Journal. Journal nav/section/routes should hide or return 404 if disabled, and the homepage section should also disappear if no published posts. Admin drafts remain preserved and accessible. No sample published posts seeded. Start with a Markdown editor + preview and image support; syntax highlighting only when useful. Sanitization and accessibility required.

### 5.8 Contact and footer

**Label:** `CONTACT`  
**Heading:** `Let's build something that matters.`  
**Supporting:** `An interesting opportunity, a technical discussion, or just a hello.`

Show working email action plus validated GitHub/LinkedIn and other optional links. Email should use `mailto:`. No public phone number by default. A dark panel or spacious section with subtle lavender accent; footer carries monogram, copyright year (computed, not hardcoded) and only published social links. All labels and destinations editable. Avoid a public contact form and SMTP dependency for v1.

### 5.9 Empty/error/loading experiences

- Never show giant skeletons for server-rendered cached content unless actually loading.
- Missing images → intentional neutral fallback, never a broken icon.
- Empty projects/experience → section hidden or a tasteful site-owner-configurable message, not fictional seed cards.
- Journal off/empty → completely absent, including nav and sitemap.
- Disabled graph → completely absent.
- Unknown/slugs/unpublished → correctly branded 404.
- API failure → branded, non-sensitive error or stale last-known published content if an intentional cache policy supports it; never show drafts.


---

## 6. Admin Studio: product requirements

### 6.1 Philosophy

Studio is a **quiet, practical SaaS-style CMS**, not another futuristic dashboard. It shares tokens/type with the public app but prioritizes editing speed and clarity. The URL is `/studio`; only the owner knows the route through normal navigation, but its safety comes from authentication and authorization, not obscurity.

### 6.2 Admin navigation

1. **Overview:** Drafts, published counts, content needing attention; no fake traffic stats.
2. **Profile:** Display name, monogram, role, headline, tagline, intro, about, portrait, résumé, location, email, external links.
3. **Projects:** CRUD, featured flag, order, slug, media, skill relationships, detailed case study, previews, publish/unpublish.
4. **Experience:** Employer, role, dates, current flag, location, summary, achievements, skills, visibility, order.
5. **Skills:** Category CRUD, skill CRUD, labels, icon optional, sort, highlighted skills, project relationship validation.
6. **Education:** Institution, degree, dates, details, order, visibility.
7. **Constellation:** Feature toggle, relationship editor/inspect, graph preview, validation warnings.
8. **Journal:** Article list/editor/draft preview/publish; feature toggle; empty state with CTA for owner only.
9. **Media:** Upload, browse, alt text, metadata, safe deletion only when unreferenced.
10. **Appearance:** Curated theme tokens/presets, hero motif settings, minimal visual controls.
11. **Sections & Navigation:** Enable/disable, reorder, menu label, show/hide in nav.
12. **SEO & Site Settings:** Site title, meta description, Open Graph image, canonical origin, sitemap preferences.
13. **Account:** Change password, sign out, recent account activity; no public signup.

### 6.3 Required editor workflow

The core workflow is **Edit → Save Draft → Preview Draft → Publish → Public Site Updates**. Both a visible Save Draft action and clear unsaved-change indicators are required. A simple auto-save may be added later, but never silently publish.

- **Create:** New item starts as draft; absent from public queries.
- **Edit:** Modifying a published item changes its **draft** only. Existing published revision remains visible until explicit republish.
- **Preview:** Studio previews the draft with the same presentation components when feasible, within an authenticated area. A preview must never be publicly accessible via a guessable token or unprotected route.
- **Publish:** Validate content, required fields, references, slug uniqueness, and media. Atomically point the item to the selected immutable revision; record who/when. Invalidate affected public caches.
- **Unpublish:** Remove published pointer while retaining all revisions. Remove from public site, graph, sitemap and nav; no data loss.
- **Reorder:** Save explicit numeric orders in database; public respects it.
- **Delete:** Soft-delete by default (owner can restore). Remove from public immediately; handle references and redirect policy.
- **Revisions:** Show revision history with timestamp/author. Allow restoring an earlier revision into a new draft, then republishing. Never mutate historical revisions.
- **Feature toggle:** Turning off Journal/Constellation hides its public UI but preserves records and settings. It must not erase data.

### 6.4 UX states and safety

- Clear loading, success, validation, and permission errors.
- Visible Draft / Published / Unpublished / Unsaved Changes statuses (status labels, not decorative site badges).
- Confirmation for unpublish and delete; offer undo/restore for soft-delete.
- Failed publication shows field-level errors without losing a draft.
- Block double submit and stale edit overwrites (`draft_version` concurrency check).
- Table/list search and sort for projects, experiences, skills and articles.
- Image uploads show progress, thumbnail, usage information and alt-text editor.
- Warn before navigating away from unsaved changes.
- No browser password or session tokens stored in localStorage.

---

## 7. Technical architecture: compact, deployable monorepo

### 7.1 Components and request flow

```text
Visitor browser
      |
      | HTTPS 443
      v
 Caddy reverse proxy (only public 80/443)
      | \
      |  \-- /api/v1/*  ---> Spring Boot REST service (private Docker network)
      |                    |         \
      |                    |          \--> PostgreSQL (private network, persistent volume)
      |                    |
      |                    \--> local persistent media storage
      | 
      +---- /* -----------> Next.js App Router (private Docker network)
      |
      +---- /media/* -----> vetted uploaded media, read-only serving

Owner: /studio -> Next.js UI -> same-origin /api/v1/auth, /api/v1/admin
Public Next SSR/RSC -> Spring Boot public API using private server-side API origin
Publish -> Spring Boot -> authenticated internal revalidation endpoint in Next.js
```

Everything goes through the **same public HTTPS origin**; this simplifies CORS, cookie safety, and SEO. Use an internal service URL only for server-side Next fetches. Browser requests use relative `/api/v1/...` paths. Never expose Spring Boot, PostgreSQL, or media write ports to the internet. Runtime media content is not copied into the Next.js build.

### 7.2 Technology choices

| Layer | Choice / constraints |
|---|---|
| Frontend | Next.js App Router, TypeScript strict, React Server Components for public pages |
| Styling | Tailwind CSS + CSS variables, typography tokens, Motion only for meaningful interactions |
| Icons | Lucide; technology logos optional and licensed/attributed as applicable |
| Graph | Lightweight SVG/React Flow as justified, no Three.js/WebGL |
| Backend | Java 21 LTS or compatible supported Java LTS, Spring Boot stable compatible with chosen JDK |
| Persistence | Spring Data JPA or Spring JDBC for straightforward data access; do not introduce both without reason |
| Schema | Flyway versioned SQL migrations, PostgreSQL |
| Validation | Jakarta Bean Validation, typed discriminated payload DTOs, URL and file validation |
| Security | Spring Security, secure server-side sessions, Spring Session JDBC/PostgreSQL |
| Tests | JUnit + Spring Boot integration tests, frontend component tests, Playwright E2E |
| Packaging | Multi-stage Docker builds, Next standalone output, non-root containers where practical |
| Reverse proxy | Caddy, automatic HTTPS and sensible security headers |
| Cache | Next.js server data cache with explicit revalidation; no Redis initially |
| Content | Typed structured JSON payload per immutable content revision + normalized metadata and media |
| Repo | One Git repository, separate web/api, Docker Compose at root |

Pin and record **compatible supported versions** in lockfiles, `pom.xml`, Docker images and docs. Do not assume an unverified latest release. Avoid adding new tools merely because they are popular.

### 7.3 Module boundaries

- **Public web:** Server-rendered pages, SEO metadata, visual components, image presentation, accessible interactions, constellation client island.
- **Studio:** Authenticated client/server shell, editor forms, previews, state management and API clients; does not contain secret logic.
- **API public:** Read **published-only** projections; never returns draft payloads or admin-only media.
- **API admin:** Authenticate and authorize every operation; validate input, manage revisions, publish and invalidate.
- **Infrastructure:** Network, secrets, volumes, startup/migrations, backup/restore, health checks.

### 7.4 No unnecessary services

For v1 do not run Redis, Kafka, RabbitMQ, MinIO, separate background workers, or ELK. A single Next process, a single Spring Boot process, one PostgreSQL instance, and Caddy are sufficient. Local persistent uploads with external backups are appropriate for a single-VPS portfolio. Design service interfaces so external object storage can be introduced later without changing user-facing functionality.

---

## 8. Folder and module layout

Implement approximately this structure; adjust minor naming to idiomatic frameworks but preserve responsibility boundaries.

```text
sharv-portfolio/
├── README.md
├── SPEC.md                         # copy this document to repository root
├── .gitignore
├── .editorconfig
├── .env.example
├── compose.yml                     # local development (or compose.dev.yml)
├── compose.prod.yml                # production overrides / explicit prod config
├── Caddyfile
├── Makefile                        # convenience commands
├── docs/
│   ├── architecture.md
│   ├── api.md
│   ├── content-model.md
│   ├── local-development.md
│   ├── deployment-contabo.md
│   ├── backup-restore.md
│   └── milestones.md
├── scripts/
│   ├── bootstrap-admin.sh
│   ├── backup-db.sh
│   ├── restore-db.sh
│   └── smoke-test.sh
├── apps/
│   └── web/
│       ├── package.json
│       ├── package-lock.json        # or pnpm lockfile, choose one manager
│       ├── next.config.ts
│       ├── tsconfig.json
│       ├── public/                  # only generic static brand assets
│       ├── src/
│       │   ├── app/
│       │   │   ├── (public)/
│       │   │   │   ├── page.tsx
│       │   │   │   ├── projects/page.tsx
│       │   │   │   ├── projects/[slug]/page.tsx
│       │   │   │   ├── journal/page.tsx
│       │   │   │   └── journal/[slug]/page.tsx
│       │   │   ├── studio/
│       │   │   │   ├── login/page.tsx
│       │   │   │   ├── page.tsx
│       │   │   │   ├── projects/...
│       │   │   │   ├── experience/...
│       │   │   │   ├── skills/...
│       │   │   │   ├── journal/...
│       │   │   │   └── settings/...
│       │   │   ├── internal/revalidate/route.ts
│       │   │   ├── layout.tsx
│       │   │   ├── robots.ts
│       │   │   └── sitemap.ts
│       │   ├── components/
│       │   │   ├── ui/              # buttons, forms, dialog, badges, empty state
│       │   │   ├── shell/           # navbar, footer, containers, section headings
│       │   │   ├── portfolio/       # hero, work, timeline, about, contact
│       │   │   ├── constellation/   # graph, node, detail pane, mobile fallback
│       │   │   ├── journal/         # article list, renderer
│       │   │   └── studio/          # editor layouts, sidebars, previews
│       │   ├── features/
│       │   │   ├── auth/
│       │   │   ├── content/
│       │   │   ├── media/
│       │   │   ├── publication/
│       │   │   └── appearance/
│       │   ├── lib/
│       │   │   ├── api/             # server and browser clients separated
│       │   │   ├── schemas/         # runtime validation where useful
│       │   │   ├── config/
│       │   │   └── utils/
│       │   ├── styles/
│       │   └── types/
│       └── tests/
├── services/
│   └── api/
│       ├── pom.xml
│       ├── Dockerfile
│       └── src/
│           ├── main/
│           │   ├── java/com/sharv/portfolio/
│           │   │   ├── PortfolioApplication.java
│           │   │   ├── config/
│           │   │   ├── security/
│           │   │   ├── auth/
│           │   │   ├── content/
│           │   │   │   ├── domain/
│           │   │   │   ├── persistence/
│           │   │   │   ├── application/
│           │   │   │   └── web/
│           │   │   ├── publication/
│           │   │   ├── media/
│           │   │   ├── publicapi/
│           │   │   ├── adminapi/
│           │   │   ├── audit/
│           │   │   └── common/
│           │   └── resources/
│           │       ├── application.yml
│           │       ├── db/migration/
│           │       └── seed/        # honest, idempotent initial data
│           └── test/java/com/sharv/portfolio/
└── infra/
    ├── caddy/
    ├── backup/
    └── examples/
```

**Important Next.js route detail:** Route groups `(public)` are invisible in the URL. A separate Studio root prevents public header/footer rendering on admin screens. Avoid creating the same route accidentally in multiple groups.

---

## 9. Database model and data integrity

### 9.1 Why this model

Projects, experiences, journal posts and the owner's profile are edited frequently but public content should remain stable until publication. The right balance for a small owner-managed portfolio is:

1. A normalized **content entry** row for type, identity, slug, order, feature flag and lifecycle.
2. **Immutable revisions** containing schema-validated typed JSON payloads.
3. Explicit pointers to the latest **draft** and currently **published** revision.
4. A relational **media** table and **admin user** table.
5. Relationships between published projects/experience and skills represented by stable content-entry UUIDs in validated revision payloads; public graph derives from published pointers.

This is **not** an arbitrary schema-less JSON dump: each content `kind` has strict Java DTOs, validators, sample schema, and migration-aware schema version. Using JSON revisions avoids cloning every table into separate draft/published tables while retaining publish history.

### 9.2 Required tables

| Table | Essential fields and rules |
|---|---|
| `admin_user` | `id UUID PK`, `email CITEXT UNIQUE` (or normalized lower-case text unique), `password_hash`, `is_active`, `password_changed_at`, timestamps; **no default admin credentials** |
| `content_entry` | `id UUID PK`, `kind VARCHAR(32)`, `slug TEXT NULL`, `sort_order INT`, `is_featured BOOLEAN`, `draft_revision_id UUID NULL`, `published_revision_id UUID NULL`, `published_at TIMESTAMPTZ`, `deleted_at TIMESTAMPTZ`, timestamps, `created_by` |
| `content_revision` | `id UUID PK`, `entry_id UUID FK`, `version INT`, `payload_schema_version INT`, `payload JSONB NOT NULL`, `created_by UUID FK`, `created_at`, optional `change_note`; unique `(entry_id, version)` |
| `media_asset` | `id UUID PK`, `storage_key UNIQUE`, `original_name`, `mime_type`, `size_bytes`, `sha256`, `width/height NULL`, `alt_text`, `visibility`, uploader, timestamps, optional `deleted_at` |
| `admin_audit_event` | `id`, `actor_id`, `action`, `target_kind`, `target_id`, safe metadata JSONB, timestamp, optional IP hash; **never store passwords/tokens** |
| `slug_redirect` | `id`, `kind`, `old_slug`, `new_slug`, timestamps; unique `(kind, old_slug)`; prevent loops |
| `SPRING_SESSION` tables | Provided by Spring Session JDBC migrations for database-backed server sessions |

Constraints and indexes:

- `content_entry.kind` from approved enum: `PROFILE`, `SITE_CONFIG`, `PROJECT`, `EXPERIENCE`, `EDUCATION`, `SKILL`, `SKILL_CATEGORY`, `ARTICLE`.
- Partial unique index on `(kind, lower(slug))` for active rows with a slug; scope slugs per kind. Restrict reserved path names and validate ASCII URL-safe slugs.
- `slug` mandatory for `PROJECT`, `ARTICLE`; singleton unique kinds `PROFILE`, `SITE_CONFIG` created exactly once, enforced by service/DB where feasible.
- Foreign keys for revisions and pointers; a published pointer must belong to the same entry (verify transactionally, consider composite uniqueness/FK).
- `deleted_at` soft deletion; public endpoints never include soft-deleted rows.
- Index content by `kind, sort_order`, and published visibility, publication time, and slug.
- Use UTC timestamps; render local dates in UI.
- `payload` validation happens **before** save and **again** before publish. Unknown content types are rejected.
- Add `draft_version` / optimistic version column to `content_entry` (`@Version` or explicit `If-Match`) to prevent overwriting another edit.
- Media IDs in revisions must exist and be permitted for publication. Never allow arbitrary file paths.

### 9.3 Suggested migration structure

```text
V1__admin_user.sql
V2__content_entry_revision.sql
V3__media_asset.sql
V4__audit_events_redirects.sql
V5__spring_session.sql
V6__indexes_and_constraints.sql
```

Use actual Flyway SQL appropriate to the selected supported PostgreSQL version; migration files must be rerunnable safely via Flyway history, not ad-hoc SQL in a container entrypoint. A sample **illustrative** core DDL is below; make the final migration compile, including FK creation order:

```sql
CREATE TABLE content_entry (
    id UUID PRIMARY KEY,
    kind VARCHAR(32) NOT NULL,
    slug TEXT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    draft_revision_id UUID NULL,
    published_revision_id UUID NULL,
    draft_version BIGINT NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ NULL,
    deleted_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE content_revision (
    id UUID PRIMARY KEY,
    entry_id UUID NOT NULL REFERENCES content_entry(id),
    version INTEGER NOT NULL CHECK (version > 0),
    payload_schema_version INTEGER NOT NULL DEFAULT 1,
    payload JSONB NOT NULL,
    created_by UUID NOT NULL REFERENCES admin_user(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    change_note TEXT,
    UNIQUE (entry_id, version)
);

ALTER TABLE content_entry
    ADD CONSTRAINT fk_draft_revision
    FOREIGN KEY (draft_revision_id) REFERENCES content_revision(id);
ALTER TABLE content_entry
    ADD CONSTRAINT fk_published_revision
    FOREIGN KEY (published_revision_id) REFERENCES content_revision(id);

CREATE UNIQUE INDEX uq_active_entry_slug
  ON content_entry (kind, lower(slug))
  WHERE slug IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX idx_content_public
  ON content_entry (kind, sort_order, published_at)
  WHERE published_revision_id IS NOT NULL AND deleted_at IS NULL;
```

Implement `admin_user` first, validate published/draft pointer ownership in service transaction, and add stronger composite constraints if practical. This DDL is a guide, **not** a shortcut around compiling and testing migrations.

### 9.4 Typed revision payloads (v1 contracts)

#### `PROFILE` (singleton)

```json
{
  "displayName": "Sharv Dalal",
  "monogramOverride": null,
  "role": "Backend Software Engineer",
  "city": "Nagpur",
  "country": "India",
  "heroEyebrow": "BACKEND SOFTWARE ENGINEER / NAGPUR, INDIA",
  "heroTagline": "Building the systems behind the experience.",
  "heroDescription": "Backend software engineer working on reliable APIs, distributed systems, payments, and real-world products.",
  "aboutMarkdown": "...",
  "portraitMediaId": null,
  "resumeMediaId": null,
  "contactEmail": "sharvdalal@gmail.com",
  "socialLinks": [
    { "label": "GitHub", "url": "https://github.com/shardstax" },
    { "label": "LinkedIn", "url": "https://www.linkedin.com/in/sharv-dalal" }
  ]
}
```

The `heroEyebrow` can be generated from role/location in the UI unless overridden, but changes to either must produce correct public text. Prefer a single source rather than independent fields that silently contradict each other.

#### `PROJECT`

```json
{
  "title": "AirStay",
  "shortSummary": "A booking platform engineered for reliability, concurrency, and efficient search.",
  "role": "Project developer",
  "coverMediaId": null,
  "galleryMediaIds": [],
  "skillIds": ["UUID-of-Java", "UUID-of-Spring-Boot"],
  "sourceUrl": "https://github.com/shardstax/Airstay",
  "demoUrl": "https://airstay.freemyip.com",
  "caseStudy": [
    { "heading": "The challenge", "markdown": "..." },
    { "heading": "What I built", "markdown": "..." },
    { "heading": "Technical decisions", "markdown": "..." },
    { "heading": "Results", "markdown": "..." }
  ],
  "seo": { "title": null, "description": null, "ogMediaId": null }
}
```

The UUID strings above are **placeholders for real seeded UUID references**, not literal values. Project role/technical claims must be verified; do not invent a team size or specific responsibility. A demo URL may be stored but must be checked by the owner before featuring it as a working live demo.

#### `EXPERIENCE`

```json
{
  "jobTitle": "Software Engineer",
  "organization": "Pinnove",
  "location": "Nagpur, India",
  "startDate": "2024-11-01",
  "endDate": null,
  "isCurrent": true,
  "summary": "Backend engineering for fintech and ERP software.",
  "achievements": ["...", "..."],
  "relatedSkillIds": [],
  "companyUrl": null,
  "companyLogoMediaId": null
}
```

When only a month is known, `startDate` may encode the first of the month but the **UI must display month/year**; do not imply a verified exact starting day. Alternatively model `startYear/startMonth` explicitly. Validate end date ≥ start date.

#### `SKILL_CATEGORY` / `SKILL`

```json
// SKILL_CATEGORY
{ "name": "Core Backend", "description": null }

// SKILL
{
  "name": "Spring Boot",
  "categoryId": "UUID-of-published-category",
  "iconKey": "spring",
  "showInHero": true,
  "websiteUrl": "https://spring.io/projects/spring-boot"
}
```

Do not invent custom icon URLs or attach icons by unsafe HTML. Icons can be mapped to a finite safe local dictionary and fallback to text. Every skill relationship is a stable UUID, not a name string.

#### `EDUCATION`

```json
{
  "institution": "D.Y. Patil College of Engineering",
  "location": "Pune, India",
  "credential": "B.E. in Electronics and Telecommunication",
  "startMonth": "2020-08",
  "endMonth": "2024-06",
  "details": "CGPA 8.71/10"
}
```

#### `ARTICLE`

```json
{
  "title": "",
  "excerpt": "",
  "bodyMarkdown": "",
  "category": "Backend Engineering",
  "tags": [],
  "coverMediaId": null,
  "seo": { "title": null, "description": null, "ogMediaId": null }
}
```

Do not seed published articles. Computing reading time from actual plain text is fine; never claim that nonexistent articles were written.

#### `SITE_CONFIG` (singleton)

```json
{
  "siteTitle": "Sharv Dalal — Backend Software Engineer",
  "siteDescription": "Backend engineering, projects and experience of Sharv Dalal.",
  "canonicalOrigin": null,
  "defaultOgMediaId": null,
  "theme": {
    "preset": "noir-signal",
    "accent": "#A78BFA",
    "heroMotifEnabled": true
  },
  "sections": [
    { "key": "hero", "order": 0, "enabled": true, "showInNav": false, "label": "Home" },
    { "key": "work", "order": 10, "enabled": true, "showInNav": true, "label": "Work" },
    { "key": "experience", "order": 20, "enabled": true, "showInNav": true, "label": "Experience" },
    { "key": "constellation", "order": 30, "enabled": true, "showInNav": true, "label": "Constellation" },
    { "key": "skills", "order": 40, "enabled": true, "showInNav": true, "label": "Skills" },
    { "key": "about", "order": 50, "enabled": true, "showInNav": true, "label": "About" },
    { "key": "journal", "order": 60, "enabled": false, "showInNav": true, "label": "Journal" },
    { "key": "contact", "order": 70, "enabled": true, "showInNav": true, "label": "Contact" }
  ],
  "featuredProjectsLimit": 4
}
```

A `section.enabled` flag controls public visibility, and article counts/required data control whether an enabled section renders. Feature toggles **do not delete** any content. Extend config with per-section headings/descriptions if editable headings are desired; provide safe defaults, not raw arbitrary component props. `canonicalOrigin` remains unset in development and is set to the purchased domain at deployment.

### 9.5 Publication transactions and versioning

- Draft save adds a new immutable revision and updates `draft_revision_id`; never modifies `published_revision_id`.
- Publish validates **full payload and all published references** (or explicitly marks allowed missing optional references), then sets `published_revision_id` to the selected revision atomically, updates `published_at`, and writes an audit event.
- Public read models **always** join through `published_revision_id` and exclude soft-deleted entries.
- `PROFILE` and `SITE_CONFIG` are seeded as published so the homepage renders out of the box. A first-time owner may edit them without publicly changing content until publish.
- Reorder is a published change: either store ordering in a published `SITE_CONFIG` for section order, or update entry `sort_order` via an explicit **publish ordering** action. **Do not let saving a draft reordering affect public order silently.**
- `is_featured`, slug and public sort must be part of a published snapshot or gated via explicit publish action; otherwise modifying them in Studio leaks unpublished changes. Recommended: place `featured`, `sortOrder`, and canonical slug in the immutable revision payload, while keeping entry columns as **published projections** updated only on publish. Alternatively separate draft/public metadata columns. Choose one consistent strategy and test it.
- Unpublish nulls the published pointer, preserves history, and removes from graph/search.
- Slug changes should create a safe 301 redirect for previously published slugs, not silently break old links; if impossible in the initial milestone, lock slug changes after first publish and document future support.
- Revisions and audit events are append-only. Concurrency conflict (409) includes a clear Studio resolution path.

### 9.6 SQL, search, and scalability

No full-text search service required. Small-scale project/article filtering can use PostgreSQL and frontend controls. Add proper pagination to admin lists. Avoid N+1 queries by batching published data and skill projections. Use prepared queries/JPA params; never build SQL from user-controlled sort column names.

---

## 10. Backend API contracts

All API paths start with `/api/v1`. Use consistent JSON (`camelCase`), ISO-8601 timestamps, UUIDs, structured validation errors and appropriate HTTP statuses. Public endpoints return safe **published** projections; admin endpoints return draft metadata/revisions only for authenticated owner. An OpenAPI spec generated from controllers is useful but not a substitute for tests.

### 10.1 Public read-only endpoints

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/public/home` | Published profile, site config, featured projects, experience, skills/categories, education, optional journal teasers, available feature flags |
| `GET` | `/public/projects` | Paginated published projects; support simple filters |
| `GET` | `/public/projects/{slug}` | One published project case study or 404/redirect |
| `GET` | `/public/constellation` | Derived graph of published nodes/edges; 404 or disabled response when feature off |
| `GET` | `/public/journal` | Paginated published articles when Journal on; 404 otherwise |
| `GET` | `/public/journal/{slug}` | Published article when on; 404 otherwise |
| `GET` | `/public/sitemap-data` | Published route list for Next dynamic sitemap, only if needed |
| `GET` | `/health` | Public minimal liveness without sensitive internals |

Public `home` payload should be normalized enough to avoid over-fetching but simple for Server Components to render. For example:

```json
{
  "profile": { "displayName": "Sharv Dalal", "role": "Backend Software Engineer" },
  "site": { "theme": { "preset": "noir-signal" }, "sections": [] },
  "featuredProjects": [],
  "experience": [],
  "skillCategories": [],
  "education": [],
  "journalTeasers": [],
  "featureVisibility": { "constellation": true, "journal": false },
  "publishedContentVersion": "opaque-version-id"
}
```

This example omits additional required fields for brevity; implement real typed DTOs. Use a server-side published version/ETag when useful for caching. Never return password hashes, draft payloads, storage filesystem paths, uploader private metadata, or internal access tokens.

### 10.2 Authentication endpoints

| Method | Route | Behavior |
|---|---|---|
| `GET` | `/auth/csrf` | Establish session/issue CSRF token via safe cookie/header mechanism |
| `POST` | `/auth/login` | Email/password authentication with throttling and uniform failure messages; rotate session ID |
| `GET` | `/auth/me` | Return minimal authenticated account details; 401 otherwise |
| `POST` | `/auth/logout` | Invalidate session and clear cookies |
| `POST` | `/auth/change-password` | Requires existing password + CSRF; invalidate other sessions if feasible |

No unauthenticated account registration endpoint. Password-reset for single owner may be an **operator CLI** requiring shell access rather than a public email recovery surface. Document the procedure. Password hash: use well-supported adaptive hashing such as Argon2id or bcrypt with appropriate cost; never plaintext, never SHA-256 alone.

### 10.3 Admin content endpoints

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/admin/content?kind=PROJECT&page=...` | Draft/published content listing; owner only |
| `POST` | `/admin/content` | Create draft entry with kind and validated payload |
| `GET` | `/admin/content/{id}` | Draft, published, metadata and status |
| `PUT` | `/admin/content/{id}/draft` | New draft revision with optimistic concurrency |
| `POST` | `/admin/content/{id}/publish` | Validate and publish selected/current revision |
| `POST` | `/admin/content/{id}/unpublish` | Remove published pointer |
| `DELETE` | `/admin/content/{id}` | Soft-delete, remove from public |
| `POST` | `/admin/content/{id}/restore` | Restore soft-deleted entry |
| `GET` | `/admin/content/{id}/revisions` | Immutable history |
| `POST` | `/admin/content/{id}/restore-revision` | Create draft from an earlier revision |
| `PUT` | `/admin/content/reorder` | Publish atomic ordering changes with explicit intent |
| `POST` | `/admin/media` | Multipart upload, MIME/file safety checks |
| `GET` | `/admin/media` | Search/paginate media library |
| `PATCH` | `/admin/media/{id}` | Update alt text / allowed metadata |
| `DELETE` | `/admin/media/{id}` | Safe logical delete if not referenced |
| `GET` | `/admin/audit` | Small paginated view of actions |

The same generic content endpoints can serve all typed content kinds **internally**, but Studio should present specialized editors and validation per kind. It must not expose raw arbitrary JSON forms to nontechnical use as the only editing method.

### 10.4 Error semantics

```json
{
  "type": "VALIDATION_ERROR",
  "message": "The draft cannot be published.",
  "fieldErrors": {
    "title": "Title is required",
    "skillIds[0]": "Referenced skill does not exist"
  },
  "requestId": "safe-correlation-id"
}
```

- 400 malformed input; 401 unauthenticated; 403 unauthorized; 404 absent, hidden, or unpublished; 409 stale edit/slug conflict; 413 upload too large; 415 unsupported media; 429 throttled; 500 generic server failure.
- Do not return SQL exception internals, Java stack traces, filesystem paths or security secrets to clients.
- Use global exception handler, request logging with PII minimization, and predictable response types.

---

## 11. Authentication, authorization, and security

### 11.1 Owner account initialization

The project does not know the final private admin email or password. **Never embed a default password or ask Codex to invent one.** Provide a one-time local/production CLI:

```bash
# Example shape; implement securely, with hidden password prompt
./scripts/bootstrap-admin.sh
```

The script should securely prompt for email/password (non-echo input), validate strength, upsert only as explicitly requested, hash using the backend's actual password encoder, and not echo/log secrets. Use restricted shell access and do not ship real secrets in `.env.example`. Allow future password reset from an operator command.

### 11.2 Session design

Recommended: Spring Security form/JSON authentication with Spring Session JDBC stored in PostgreSQL. Browser receives an **HttpOnly, Secure, SameSite=Lax or Strict session cookie** scoped appropriately. Invalidate and rotate session IDs upon login. Set inactivity expiration, logout invalidation, and `Cache-Control: no-store` for sensitive responses. Admin browser uses `credentials: 'include'` on same-origin API calls; never keep a JWT or access token in localStorage.

Use CSRF protection for all authenticated state-changing requests. Provide a robust CSRF bootstrap token route and send expected header/token with login, logout, and admin mutations. Do not globally disable CSRF to make POST requests work. Same-origin setup generally avoids broad CORS configuration; do not allow arbitrary origins with credentials.

### 11.3 Authorization boundary

Every `/api/v1/admin/**` operation is authenticated and owner-authorized in **Spring Security** and at service boundaries as appropriate. Every draft and unpublished media access checks authorization. A hidden `/studio` path and `noindex` are **not** sufficient protection. Studio UI can redirect unauthenticated visitors to login; public API auth is the final authority. Avoid accidental leaked server component fetches of draft data.

### 11.4 Defenses

- Login rate-limit keyed by account + IP with bounded memory/database storage; no Redis required. A simple trusted reverse-proxy rate limit can help, but backend enforcement is essential.
- Uniform login errors; reasonable password length and hashing costs.
- Strong security headers: HSTS (after HTTPS confirmed), X-Content-Type-Options, referrer policy, clickjacking restrictions, sensible CSP. Avoid overly permissive CSP for convenience.
- Sanitize journal/project Markdown rendering and disallow arbitrary HTML/JS/event handlers. Validate external protocols to `https`/`http` where appropriate, `mailto` only for email UI.
- Parameterize SQL and validate enum/sort inputs.
- Strict media validation, size caps, content-sniff MIME, opaque storage keys; no executable uploads, no public SVG upload in v1.
- Do not embed secrets or full DB connections in `NEXT_PUBLIC_*`; keep server-only and admin environment variables separate.
- Limit admin cookie/session exposure; do not log raw session cookies, email passwords, CSRF secrets, or reset tokens.
- Add `X-Robots-Tag: noindex, nofollow` to Studio and exclude Studio from sitemap; **security is still enforced server-side**.
- Ensure public media cannot leak drafts: uploaded assets are initially private, then exposed through permitted references or explicit public visibility on publish. Never let a predictable public `/media` URL reveal an unpublished private draft file unless the owner explicitly publishes that asset.
- Protect internal Next cache-revalidation endpoint with a high-entropy secret and internal Docker network restriction where possible; never expose it for unauthenticated visitors to purge arbitrary cache paths.

### 11.5 Privacy

The résumé contains personal details. The owner should be able to choose which file is publicly downloadable, but **do not auto-publish the telephone number separately**. Avoid analytics/cookies beyond essential session cookies in v1. If analytics is added later, make it privacy conscious, disabled by default, and visible in configuration.

---

## 12. Media library and uploads

### 12.1 Required supported media

- Images: JPEG, PNG and WebP, with image dimension extraction, automatic safe serving and reasonable limits (e.g. configurable 10MB per image).
- Résumé: PDF only (e.g. configurable 15MB max); **PDF upload is admin-only**, public download only when owner publishes the file reference.
- SVG is not accepted as an arbitrary upload for v1 due to active-content risks. Use trusted, source-controlled SVG illustrations/icons for the design itself.
- File names stored for display, but storage keys must be random opaque identifiers and never trust user-provided path characters.

### 12.2 Storage semantics

On a single VPS, persist files to a mounted volume accessible for writes only by backend and for public reads only through authorization-aware serving. **Do not directly file-serve every uploaded asset to the internet**, because unpublished media may exist. Implement one of:

1. Spring endpoints with public/private media visibility checks (simple, safest initially); optionally use `X-Accel`-style protected file serving only if configured correctly; **or**
2. Separate storage prefixes/volumes for public published assets and private drafts, copying/marking assets during publication and never exposing the private prefix through Caddy.

Choose **one correct strategy**, explain it in `docs/architecture.md`, and test draft-media isolation. Store usage references so admin can see where an asset is used before deletion. Responsive image derivatives are optional early on; keep the design performant using correct dimensions and formats.

### 12.3 Media library editor

Grid/list, upload, preview, MIME/size display, alt text, usage count, safe remove, confirmation. Do not allow deletion of an asset referenced by any published revision without first replacing references. Consider old revisions when purging physical files; the simplest solution is **logical deletion + later explicit garbage collection**.

---

## 13. Rendering, caching, SEO, and public freshness

### 13.1 Next.js rendering strategy

Use React Server Components on public routes. Fetch public data from the Spring Boot service using the private Docker DNS name server-side, and apply Next.js cache tags or a supported equivalent. Client-side islands are appropriate only for Constellation, hamburger nav, lightweight interactions and Studio editors. Avoid fetching the entire home page through a client-side effect on first load.

### 13.2 Cache invalidation on publish

When a published revision, section setting or relevant visibility changes:

1. Backend commits the publish transaction.
2. Backend triggers an authenticated **internal** Next.js revalidation endpoint using a server-only secret.
3. Next invalidates the relevant cache tag/path (`portfolio:home`, `projects`, `project:{slug}`, `journal`, `constellation`, sitemap, etc.).
4. On failure, backend logs/queues a retry or relies on a **short fallback revalidation TTL**, and Studio reports that publish succeeded but public cache refresh is delayed; never claim immediate refresh without confirmation.
5. Public response is generated from the database’s published revision only.

Avoid stale client/CDN caches that remain indefinitely after publishing. `robots.txt` and `sitemap.xml` must reflect published content, feature toggles and canonical domain settings.

### 13.3 SEO

- Per-page title/description derived from published content and editable SEO overrides.
- Open Graph and Twitter card metadata with real uploaded social-preview image when available.
- JSON-LD Person/SoftwareSourceCode where appropriate, based only on verified published data; omit unsupported claims.
- Canonical URLs use configured production domain (not localhost) and proper slash handling.
- Sitemap includes only published project/article pages; excludes `/studio`, `/api`, previews and disabled Journal.
- Return 404 for unpublished/disabled pages so they are not indexable.
- `alt` descriptions on meaningful images; decorative images explicitly empty alt.

### 13.4 Performance targets

Aim for high real-world Core Web Vitals; prioritize LCP, CLS, and responsiveness over decorative effects. As an internal QA goal, target strong Lighthouse accessibility/performance scores in a production build on a representative device, but do not introduce a fake metric UI or misrepresent a single run as production traffic. Avoid third-party fonts at runtime, ship few client-side libraries, lazy-load the graph below the fold and deliver properly sized images.


---

## 14. Initial content: verified résumé-based seed data

The initial public content must not be blank, but it must also not invent information. Below is a self-contained seed pack based on the owner's supplied résumé in the planning conversation. Treat it as **editable initial copy**, not permanent source code. For project-specific screenshots or full résumé binary, seed references only when actual files are available; otherwise the owner uploads them in Studio.

### 14.1 Owner / public identity

| Field | Initial value |
|---|---|
| Full name | **Sharv Dalal** |
| Job title | **Backend Software Engineer** |
| City/country | **Nagpur, India** |
| Contact email | **sharvdalal@gmail.com** |
| GitHub | **https://github.com/shardstax** |
| LinkedIn | **https://www.linkedin.com/in/sharv-dalal** |
| Hero tagline | **Building the systems behind the experience.** (proposed portfolio copy, not a résumé quote) |
| Hero description | **Backend software engineer working on reliable APIs, distributed systems, payments, and real-world products.** (proposed copy grounded in work) |
| Personal photo | Unset until uploaded |
| Résumé media | Unset until uploaded; hide download button if not configured |
| Public phone | **Unset; do not display by default** |
| Availability status | Unset; do not claim “open to work” automatically |

Suggested About text for seeding (owner may rewrite):

> I'm Sharv, a backend software engineer based in Nagpur, India. I work on lending and ERP software, with a focus on reliable backend systems, permission management, and payment workflows. I enjoy turning complex technical problems into practical products. Outside my professional work, I've explored booking-system reliability with AirStay and geospatial flood analysis with GeoSAR Drishti. I graduated from D.Y. Patil College of Engineering in Pune with a degree in Electronics and Telecommunication Engineering.

Use this as content, not hardcoded JSX. The page should gracefully handle a shorter or completely rewritten biography.

### 14.2 Experience seed

**Pinnove — Software Engineer**  
**Location:** Nagpur, India  
**Period:** November 2024 – Present  
**Domain:** Fintech and ERP software

Résumé-supported contributions (can be split into concise UI bullets + expanded details):

1. Built a **read-only Java/Spring Boot authorization audit service** to examine versioned tenant permission snapshots over JDBC, flag cross-tenant assignments, orphaned ACL mappings and role-hierarchy drift.
2. Built a **configuration-driven PHP/CakePHP loan payment allocation engine** covering principal, interest, fees, cheques and taxes, cutting integration time from about a week to under two days.
3. Replaced full loan-lineage rebuilds with **incremental repair using a MySQL closure-table DAG**; checked lineage across **156,644 loans** and indexed **96,038 shortcuts** for direct-root lookups.
4. Implemented **tenant-isolated RBAC** with configurable overrides and atomic cache invalidation, loading page permissions in **three database queries**.
5. Automated CSV matching/bulk updates for onboarding/reporting, reducing manual processing effort by **approximately 40%**.
6. Created PHPUnit regression coverage for rollback, allocation limits, settlement mapping and tenant isolation.
7. Led a three-engineer team through planning, code review, testing and deployment.

These are **resume claims**, not live metrics and not generic product statistics. Show only where appropriate; owner may edit/remove sensitive details. **Do not add internships or other employers** that are only depicted in concept art.

### 14.3 Projects seed

#### Project 1 — AirStay

- **Title:** AirStay
- **Summary:** A booking platform engineered for reliability, concurrency, and efficient search.
- **Source:** https://github.com/shardstax/Airstay
- **Demo URL supplied in résumé:** https://airstay.freemyip.com — store as optional; do not show “LIVE” status unless accessible/verified in deployment.
- **Technologies:** Java, Spring Boot, React, TypeScript, PostgreSQL, Redis, Kafka, Spring AI; Stripe integration and Docker Compose are mentioned in project work.
- **Facts supported by résumé:**
  - Protected room inventory during concurrent booking with PostgreSQL row locks and expiring holds.
  - Handled Stripe webhooks idempotently to avoid double-counted inventory.
  - Preserved events across Kafka outages with a transactional outbox.
  - Validated integrations with Testcontainers in GitHub Actions.
  - Local k6 test at 100 concurrent users: search throughput increased from **945 to 2,119 searches/second (2.24×)** with Redis caching. **If shown, clearly label it a local benchmark**, not production traffic.
  - Implemented Spring AI-powered hotel search that retains date/room/amenity constraints across turns; secured admin controls with Spring Security.
- **Preview image:** None until actual uploaded project screenshots are supplied. Use a clearly illustrative abstract fallback.
- **Initial featured:** Yes.

#### Project 2 — GeoSAR Drishti

- **Title:** GeoSAR Drishti
- **Summary:** Turning complex satellite radar measurements into accessible flood insights.
- **Source:** https://github.com/InfoVerse-Cosmos/ICT-GeoSARDrishti
- **Technologies:** Python, FastAPI, React, OpenAI API, NASA-ISRO NISAR radar data.
- **Facts supported by résumé:**
  - Mapped **320.7 sq km** of open water at the July 2026 Assam flood peak and **103.3 sq km** post-monsoon using NISAR radar data.
  - Replaced whole-scene Otsu thresholding with a capped dark-tail Otsu approach to reduce dry-land false positives.
  - Streamed selected windows from **7 GB HDF5 files** using parallel HTTP range requests, with cancellable background analysis and progress/ETA.
  - Generated plain-language summaries from radar data with an LLM, rejecting unsupported numbers and providing fallback behavior.
- **Preview image:** None until actual uploaded project imagery is supplied; abstract geospatial placeholder is acceptable if not presented as real data.
- **Initial featured:** Yes.

#### Adding further work

Do not invent a third project to fill space. Studio must allow an unlimited practical number of projects, with featured flags and ordering. Cards/layout should scale from two items to many without a redesign. Any future project can have minimal information and still render well, or a deep case study.

### 14.4 Skills seed

Organize without inflated expertise ratings. Initial categories and skills can be edited via Studio.

**Core Backend:** Java, PHP, SQL, Python, JavaScript, TypeScript, Spring Boot, Spring Data JPA, Spring Security, Spring AI, REST APIs, CakePHP, FastAPI.  
**Frontend:** React, HTML, CSS, Tailwind CSS, Bootstrap, jQuery.  
**Data & Infrastructure:** PostgreSQL, MySQL, Redis, Kafka, Docker Compose.  
**Testing & Delivery:** JUnit 5, Testcontainers, PHPUnit, pytest, k6, Maven, Git, GitHub Actions.

Use an appropriate **curated set** of these in the visual homepage skill groups; do not render every single skill as a distracting wall of chips. Studio can change category, visibility, sort order and hero highlighting. Ensure Constellation relationships only connect items genuinely used in the associated project/experience.

### 14.5 Education seed

**D.Y. Patil College of Engineering**, Pune, India  
**B.E. in Electronics and Telecommunication**  
**August 2020 – June 2024**  
**CGPA: 8.71/10**

### 14.6 Journal seed

**Zero published articles.** The feature toggle should default to **off**, so the public site does not display an empty Journal section or dead link. An optional **draft-only** sample for development may be created in tests, but not as actual user-authored content and never shipped published.

### 14.7 Data provenance and onboarding

Create idempotent seeding using a deterministic seed manifest and/or stable content identifiers. It must not duplicate entries on every API restart. Seed verified public text and relationships; avoid resetting owner edits after initial setup. Use a clear environment toggle or one-time command for demo/development seed, and distinguish it from production migrations. The project should start in a nice, honest state even with no actual uploaded image files.

---

## 15. Studio screens and interaction details

### 15.1 Overview

Small summary cards with **derived counts**: published projects, drafts pending, active sections and published articles. Shortcuts to Create Project, Edit Profile and Preview Site. If counts are zero, display zero rather than invented activity. No analytics/traffic dashboard required.

### 15.2 Profile editor

Sections: Identity, Hero, About, Portrait/Resume, Contact/Socials, SEO. Inputs should have labels, helpful examples, length constraints and preview. Name change updates hero, header monogram when derived, metadata and structured-data output after publishing. Uploading a résumé should not itself publish it; first save/publish the profile reference. Hide download button until a public PDF is configured.

### 15.3 Project editor

Fields: title, slug, short summary, role, featured, manual order, cover, gallery, skill selection, source/demo URLs, SEO, typed case-study sections. Offer reorderable case-study blocks and screenshot list. Preview should reflect draft text and draft media securely. Show current public version beside draft status. Allow archive/unpublish/recover. On invalid URL, missing mandatory title, duplicate slug or unpublished skill reference, provide inline feedback.

### 15.4 Experience editor

Organization, role, location, month/year fields, current/end date, summary, editable achievement bullets, related skills, sort, optional logo/link. Validate current/end mutual exclusivity. Do not imply exact day of month if month-only data was entered.

### 15.5 Skills and Constellation editors

Skills arranged by categories, simple reordering controls, category management, optional icon mapping. For graph: an admin inspector showing relationships derived from **published** records, plus a draft preview when editing relationships. Show warnings for deleted/unpublished referenced skills; editing relationship is handled on the project/experience form, not by maintaining an unrelated second graph database.

### 15.6 Journal editor

Draft list, Markdown body editor and preview, categories/tags, optional cover, SEO, publish/unpublish. Feature toggle independent of content existence. When enabled but there are no published articles, public Journal remains hidden. If journal disabled after posts published, public routes return 404 and data persists.

### 15.7 Sections/appearance

Drag/reorder controls or accessible up/down buttons for ordering section `key`s; show preview of homepage order. Toggles for optional sections. Allow labels/headings/subheadings editing in known fields. Appearance offers restrained selection of color presets, maybe accent hex validated for contrast, and hero motif enable/disable. Do not implement freeform CSS injection or arbitrary block templates.

---

## 16. Contabo VPS production deployment

### 16.1 Operating assumptions

- Owner **already has a Contabo server**, but CPU/RAM/OS/SSH/IPv4 details are not yet supplied.
- Owner will **buy a domain later**; do not invent one.
- Initial local development must work on a normal machine without any live domain.
- Production guide should assume a modern supported Linux server distribution, Docker Engine and Docker Compose plugin, but document version checks and installation prerequisites.
- Use a production `.env` file on the VPS with strict permissions; never commit it or provide real secrets in sample files.

### 16.2 Containers

Production services:

1. **`caddy`**: only container publishing 80 and 443 on host.
2. **`web`**: Next.js standalone runtime, private network; no public host port.
3. **`api`**: Spring Boot runtime, private network; only Caddy/Next access.
4. **`db`**: PostgreSQL, persistent volume, **no public host port**.

Persistent volumes: PostgreSQL data, uploaded media, Caddy cert/config state, and backups/staging where appropriate. Use explicit network segmentation and least privilege. Place the backend API on a bridge network accessible by web/Caddy, with DB available only to backend (consider internal DB network). Health checks and restart policies. Use resource limits appropriate to actual VPS capacity; do not invent hardware assumptions.

### 16.3 Example environment variables

A checked-in `.env.example` with fake placeholder values only:

```dotenv
# Public identity / routing, replace for production
SITE_DOMAIN=portfolio.example.invalid
SITE_ORIGIN=https://portfolio.example.invalid
NEXT_PUBLIC_SITE_ORIGIN=https://portfolio.example.invalid

# PostgreSQL, never use these placeholder values in production
POSTGRES_DB=portfolio
POSTGRES_USER=portfolio_app
POSTGRES_PASSWORD=REPLACE_WITH_LONG_RANDOM_SECRET

# Private internal URLs / no NEXT_PUBLIC prefix
API_INTERNAL_URL=http://api:8080
NEXT_INTERNAL_REVALIDATE_URL=http://web:3000/internal/revalidate
REVALIDATION_SECRET=REPLACE_WITH_LONG_RANDOM_SECRET

# Java deployment settings
SPRING_PROFILES_ACTIVE=prod
SESSION_SECURE_COOKIE=true
MEDIA_STORAGE_ROOT=/srv/portfolio-media
```

The exact variable names must match the implementation; do not expose backend credential variables to browser bundles. Prefer deriving the public origin server-side instead of duplicating sources of truth; only include `NEXT_PUBLIC_SITE_ORIGIN` if the frontend genuinely needs it. **Never commit a real password.** `PORTFOLIO_ADMIN_PASSWORD` must **not** be a permanent env variable: create account via secure one-time CLI.

### 16.4 Caddy routing

Caddy routes `/api/*` and any backend-controlled `/media/*` to Spring Boot, everything else to Next.js. TLS certificates via Caddy automatic HTTPS after DNS points at VPS. Include encoding, sensible headers, timeouts and request-body limits. Conceptual configuration:

```caddyfile
{$SITE_DOMAIN} {
    encode zstd gzip

    @backend path /api/* /media/*
    handle @backend {
        reverse_proxy api:8080
    }

    handle {
        reverse_proxy web:3000
    }
}
```

This is only a starting skeleton. Add production headers and proxy trust configuration carefully. `{$SITE_DOMAIN}` is a placeholder whose value must be supplied for the real host. Do not run automatic real certificates for an unowned placeholder domain. For local development, use localhost HTTP/dev ports or a local Caddy site config.

### 16.5 Domain setup guide

Once owner buys the domain:

1. Choose apex or subdomain as canonical (e.g., `example.com` with optional `www` redirect).
2. Create DNS A record (and AAAA only if configured) pointing to Contabo IP.
3. Set `SITE_DOMAIN` / origin variables and Caddy configuration.
4. Confirm ports 80/443 reachable and no DNS conflict.
5. Start production stack and check TLS issuance.
6. Verify public pages, auth cookies, upload media, sitemap, image and résumé links, canonical URLs, redirect choice.

No final domain is necessary to begin development.

### 16.6 VPS hardening

- SSH key login; disable password-based SSH if safe and access confirmed; limited sudo users.
- OS security updates and firewall: allow only SSH and 80/443 (plus only explicitly required services).
- Docker/Compose maintained at supported versions; pin base image tags/digests where feasible.
- PostgreSQL not internet-exposed; least-privilege app DB user, separate operator/admin where necessary.
- TLS, secure cookies, password hashing, rate limiting, CSRF protection.
- Backup to a location **outside the VPS**, with tested restore process.
- Logs rotated, no secrets, health checks and disk monitoring.
- File upload limits, persistence permissions, no arbitrary file write.
- Do not expose Caddy admin endpoints, Docker socket, internal actuator endpoints, or database GUI publicly.

### 16.7 Backup and restore requirements

Document and script:

- PostgreSQL logical backup (`pg_dump`) on a schedule appropriate to personal site (e.g., daily) with retention policy.
- Uploaded media backup with consistent metadata/database references.
- Encrypted copies stored **off the Contabo instance** (the owner will choose remote storage).
- Restore guide that proves: database migrations align, admin login works, images/résumé resolve, published/draft state preserved.
- Periodic restore rehearsal or at least automated integrity check.
- Secrets and encryption keys are backed up **securely and separately**; never commit to Git.

### 16.8 CI/CD

GitHub Actions or equivalent:

- On pull request: frontend lint/typecheck/tests, Java tests, migration/integration validation.
- On main: build reproducible images and optionally push to a container registry.
- Deployment to Contabo via SSH pulling tagged images + `docker compose up -d` (recommended once configured). For early development manual deployment is acceptable with documented steps.
- No long-lived root password or SSH key in source code. Use repository secret management and restricted deploy user.
- Apply migrations at startup/one-shot job with clear failures and backup before risky upgrades. Do not run destructive migrations without review.
- Provide rollback instructions: previous image tag + compatible DB backup / forward-safe migration strategy.

### 16.9 Resource efficiency

Expect low-to-moderate portfolio traffic; no premature horizontal scaling. Build-stage memory may exceed runtime footprint, so Docker multi-stage images and CI-built artifacts can help a smaller VPS. Size resources only after observing the Contabo server's actual CPU/RAM and disk.

---

## 17. Local development and developer experience

### 17.1 First-run expectations

A new engineer should be able to clone/open the repository, copy `.env.example` to an ignored `.env`, start Postgres/API/web with one documented command, apply Flyway migrations, seed the truthful initial content, and open local portfolio and Studio.

Recommended scripts (names may be adapted but docs must agree):

```bash
make dev          # local containers or dev services
make test         # frontend + backend automated tests
make lint         # lint / typecheck
make seed         # idempotent truthful initial content, never overwrite edits
make admin-create # secure interactive owner creation
make prod-check   # verify production env and compose config
make smoke        # basic public/admin API health flows
```

You may use Docker Compose for PostgreSQL while running Next and Spring Boot natively for hot reload, or run all services in a dev compose profile. Keep steps simple and document exactly which ports are localhost-only.

### 17.2 Local ports and CORS

Option A: Next local at `http://localhost:3000`, proxy `/api` through Next rewrites to localhost Spring Boot; same-origin browser access. Option B: local Caddy reverse proxy. **Prefer same-origin** even in development so cookies and CSRF behavior resemble production. Avoid `Access-Control-Allow-Origin: *` with credentialed requests.

### 17.3 Code quality

- TypeScript strict, typed API response models, never `any` without documented reason.
- Java package-by-feature boundaries and thin controllers; validation in service/DTO layer.
- Flyway migration changes reviewed and reversible where possible.
- Use one package manager/lockfile, reproducible builds.
- ESLint, formatter, no unused code or mystery constants.
- Environment validation at startup; friendly error for missing required values, no secret leakage.
- Short `README.md` with run/test/build/deploy commands and links to detailed docs.

---

## 18. Test plan and acceptance checks

### 18.1 Backend unit/integration tests

1. Admin login rejects invalid credentials and rotates session on success.
2. No signup route exists; unauthenticated admin API returns 401.
3. Owner-only API rejects unauthenticated and unauthorized requests.
4. CSRF protection rejects state-changing requests without valid token.
5. Repeated failures trigger throttling; do not distinguish unknown account from wrong password.
6. Draft save does not modify published content.
7. Publishing updates public content; unpublish removes it.
8. Invalid slug, duplicate slug, broken skill ID, missing mandatory field → clear validation error.
9. Revision history immutable; restore creates new draft; optimistic conflict returns 409.
10. Feature toggle off hides public feature without deleting content.
11. Disabled/empty Journal returns no public listing and public journal routes 404.
12. Public constellation nodes/edges only reflect published projects/skills/experience.
13. Soft-delete removes public entry but retains restore option.
14. Uploaded private media cannot be fetched anonymously; published media can.
15. Invalid MIME/large upload/traversal filenames are safely rejected.
16. Sitemap contains only current public paths.
17. Flyway migrations succeed on a **fresh database**, and service restarts do not duplicate seed data.
18. Publish cache invalidation auth and error handling tested, including failure fallback.

### 18.2 Frontend unit/component tests

- Hero renders dynamic profile, initials and available buttons.
- Header nav shows only published/enabled sections.
- Journal absent when disabled or empty.
- Projects show from API data; no two-card hardcode.
- Project details render optional blocks safely; sanitized Markdown.
- Constellation selection shows actual neighbors and updates detail pane.
- Mobile constellation list works without graph physics.
- Studio forms preserve draft state and display validation/409 conflict.
- Missing image, absent résumé and empty optional data do not break layout.
- Reduced-motion mode disables unnecessary animation.

### 18.3 End-to-end tests (Playwright)

**Critical happy path:**

```text
Fresh setup -> public home loads with seeded profile
Owner signs in to /studio
Edit profile tagline -> Save Draft
Public home STILL shows old tagline
Owner previews new tagline inside Studio
Owner publishes
Public home shows new tagline without application rebuild
Owner unpublishes an optional project -> public project disappears / 404
Owner restores/publishes project -> public project returns
Owner disables Journal -> its nav and route disappear without data loss
Owner signs out -> protected APIs reject access
```

Additional E2E: create new project; upload media and alt text; reorder featured work; check mobile nav and graph keyboard controls; invalid slug; non-owner route protection; PDF résumé link only if published.

### 18.4 Visual QA

At minimum verify actual screenshots (not just DOM correctness) at desktop ~1440px, laptop ~1024px, tablet ~768px, mobile ~390px and ~320px for:

- Hero above the fold, name not clipped, CTA readability.
- Selected Work layout / mobile stacking.
- Experience timeline labels/dates.
- Constellation overview, selected node and mobile fallback.
- Skills, About, Journal (when enabled), Contact.
- Studio editing screen and mobile form usability.

Compare to all four references for **composition, typography, scale, spacing, colors, and visual restraint**. Iterate, but avoid redesigning approved components every milestone.

### 18.5 Operational smoke tests

- `docker compose config` passes and app containers are healthy.
- HTTPS works with real domain in production (once supplied).
- Public API and SSR work after container restart.
- Session persists across API restart as designed (when backed by JDBC session); sign-in remains secure.
- PostgreSQL data and uploads survive restart.
- Backup can restore content to a clean environment.
- Only intended ports listen publicly.
- No secrets in source, logs, frontend bundles, or browser responses.

---

## 19. Implementation roadmap and milestone boundaries

**Do not try to implement all milestones in one Codex task.** Complete them in order. Each milestone should leave a runnable, demonstrable repository; include relevant tests. Avoid elaborate commentary and avoid reprinting this spec to save tokens.

### Milestone 0 — Greenfield foundation

**Goal:** Empty directory → reproducible full-stack skeleton.

Deliver:

- Initialize Git repo, root README, this spec as `SPEC.md`, `.env.example`, `.gitignore`, editor config.
- Set up Next.js App Router + Tailwind tokens + fonts + TypeScript strict mode.
- Set up Spring Boot Java API with validation, Spring Security skeleton, PostgreSQL access, Flyway.
- Add Docker Compose local services, working Caddy/proxy plan or simple dev rewrite.
- Add `/api/v1/health` and root public shell.
- Make one command to launch locally with PostgreSQL and migrations.
- Baseline Java/frontend lint/typecheck/test smoke checks.

**Exit:** Fresh clone can start web + API + PostgreSQL; public root responds; API health/migrations pass; no committed secrets.

### Milestone 1 — First real end-to-end vertical slice **(perform after Milestone 0 in the first Codex run)**

**Goal:** Demonstrate the actual **dynamic CMS → publish → public rendering** architecture immediately, rather than building a beautiful static shell first and bolting on a backend later.

Deliver:

1. Implement `admin_user`, `content_entry`, `content_revision`, and Spring Session JDBC migrations (plus basic audit as practical).
2. Implement secure single-owner bootstrap CLI, login/logout/me, protected admin routes and CSRF. No public signup.
3. Implement typed `PROFILE` and `SITE_CONFIG` revisions with draft/published pointers, validation and optimistic conflict.
4. Seed **verified** initial profile/site config only, idempotently; create the owner interactively rather than inventing credentials.
5. Build the premium NOIR / SIGNAL homepage hero and responsive header/footer from the reference image **using published profile/site data**.
6. Build minimalist `/studio/login`, `/studio` shell and **Profile editor** (name, role, tagline, description, city/location, email, social links). Implement Save Draft, Draft Preview, Publish, Unpublish only when safe for singleton content, and visible status feedback.
7. Implement public data caching with short TTL and authenticated revalidation after publish, or a well-tested simpler initial version with a clear upgrade plan.
8. Test: edit profile draft does **not** change public hero; publish does; logout/auth protection works.
9. Add first Playwright end-to-end path or equivalent integration coverage.

**Exit:** A new owner can authenticate, edit their name/tagline, save a draft, preview it, publish and see the changed live homepage **without changing source code or redeploying**. Site remains visually coherent and mobile-friendly.

**IMPORTANT:** For the user's first new Codex session, **STOP HERE after Milestone 1** and report the files created, commands to run and test results. Do not begin Milestone 2 in the same session unless the user explicitly requests continuation.

### Milestone 2 — Projects + media + full featured-work design

- Project/revision validation and APIs.
- Project list, case-study pages, dynamic featured cards matching reference.
- Media storage with strict private/public checks, image upload, alt text and résumé upload.
- Project Studio editor, gallery, skill mapping, slug validation and safe publish.
- Seed AirStay and GeoSAR honest summary/links; illustrative fallbacks until true screenshots uploaded.
- Tests for draft isolation, publish, unpublish, uploads and slugs.

**Exit:** Owner publishes a brand-new project with images and it appears on the homepage and detail page without redeployment. No public access to unpublished images.

### Milestone 3 — Experience, skills, education, section controls

- Implement remaining typed content and admin editors.
- Experience timeline and skill groups, About education.
- Actual navigation/section ordering and feature toggles from published site config.
- Source-of-truth graph relationships captured in published project/experience revisions.
- Responsive polish and accurate seed records.

**Exit:** Owner can add/remove/edit/reorder experience, skills and education; toggle and reorder homepage sections; all public components reflect published data only.

### Milestone 4 — Engineering Constellation

- Public derived graph endpoint and deterministic graph builder.
- Interactive desktop 2D visualization matching reference.
- Accessible mobile list/details fallback; keyboard support.
- Selected node details, links, filtering, reset; feature toggle.
- Studio relationship visibility/validation.

**Exit:** Adding/publishing a project connected to a real skill updates the Constellation, and disabling the feature removes it from public UX without erasing data.

### Milestone 5 — Journal + complete site polish

- Article editor, Markdown preview, publish/unpublish and safe rendering.
- Journal index/detail, conditional visibility and SEO.
- Project detail polish, nav interactions, mobile QA, accessible micro-motion.
- Cross-page error/empty states, visual compare against all four images.

**Exit:** Journal can stay fully absent forever or activate upon first real published post; everything remains cohesive and usable.

### Milestone 6 — Production deployment, hardening, QA

- Contabo production Compose/Caddy configuration, TLS guidance, actual env schema.
- Security audit of sessions/CSRF/auth, media, API, content sanitization, host exposure.
- Automated tests and Playwright release suite, SEO/performance checks.
- Backup/restore scripts, deployment and operations docs.
- CI/CD with reproducible container builds; operator admin reset.

**Exit:** On a properly configured VPS/domain, app deploys and runs behind HTTPS, retains media/DB state, supports content publishing, can be backed up/restored and passes release checks. Do not claim TLS/domain success until actually configured and tested.

---

## 20. Definition of Done (full release)

Mark the product release-ready only if all are true:

**Design**

- [ ] Overall aesthetic closely follows the four visual reference images but remains readable, accessible and responsive.
- [ ] Hero displays the dynamic name with excellent typography and a controlled purple motif.
- [ ] Featured project cards are genuinely beautiful, data-driven and usable with varying content lengths.
- [ ] Constellation is genuinely interactive and grounded in stored relationships.
- [ ] No fake metrics, content, images posing as screenshots, or unverified achievements appear.
- [ ] Mobile layout is not a compromised desktop screenshot.

**Content/CMS**

- [ ] Name, role, bio, location, resume, socials and SEO editable without code changes.
- [ ] Projects, experiences, skills, education and article drafts created/edited/deleted/reordered safely.
- [ ] Save Draft, Preview, Publish, Unpublish and revision history work.
- [ ] Public pages show published revisions only; previews are authenticated.
- [ ] Feature toggles persist content and remove relevant UI/routes.
- [ ] Journal hidden when off or when no published articles exist.
- [ ] Dynamic section order and enabled menu items work.
- [ ] Media uploads are validated; unpublished files remain private.

**Security & operations**

- [ ] Studio not linked publicly; protected API enforces authorization regardless of route discovery.
- [ ] Owner login uses secure password hashing, sessions, CSRF defense and throttling.
- [ ] No public registration, no default password, no committed secrets.
- [ ] Migrations, idempotent seeds, and database persistence work on a clean installation.
- [ ] Content publish updates public cache without code/deployment.
- [ ] Database/admin/media ports not publicly exposed.
- [ ] Backup and restore documented and tested.
- [ ] Public routes have correct SEO, sitemap and no-index behavior for Studio.
- [ ] CI tests and production smoke tests pass.

---

## 21. Decisions Codex may make without asking

To avoid unnecessary clarification and wasted tokens, choose sensible defaults for:

- Package manager (`npm`/`pnpm`), pinned compatible versions and formatting/lint tools.
- CSS architecture and component organization within the defined design system.
- Minimal icon set and a safe graph library vs custom SVG.
- Exact PostgreSQL indexes / JPA repository structure / Java DTO classes.
- Studio form library and lightweight state management when appropriate.
- Whether admin edit pages use client-rendering while public pages use server-rendering.
- Appropriate test runners.
- Dev-server ports and local compose workflow.

**Do not decide or invent:** the user's final domain, VPS specifications, private admin password, unprovided project screenshots, extra employer history, private phone visibility, new published articles, or fake achievements. Configure unknowns safely and leave visible, actionable docs.

---

## 22. First-session handoff instruction (copy into Codex along with this file and the 4 images)

> **Begin a brand-new project from an empty repository.** Read `SPEC.md` in full; it is the only required product specification. Inspect all four uploaded reference images directly. Build the portfolio using Next.js, Spring Boot, PostgreSQL and the NOIR / SIGNAL design, following the architecture, security and CMS constraints in the spec. Start with **Milestone 0 and Milestone 1 only**: scaffold the monorepo, get local environment working, implement safe owner authentication, typed profile/site revisions, draft-preview-publish, the beautiful dynamic hero and a usable Studio profile editor, with tests. Do not generate placeholder accomplishments, fake metrics or unpublished blog posts. Do not assume existing source files. Keep output concise, avoid huge file dumps, run tests, and stop after the milestone with commands/results and any genuine blockers.

**If this document has not yet been copied to the repository:** create the repository and save the provided Markdown content as root `SPEC.md` first; then follow it. Do not ask for a previous master spec.

---

## 23. Final quality bar

The deliverable must feel **premium enough to be a project in its own right** without becoming an overengineered science fair. The user should be able to update a project, add experience, adjust their name, disable Journal, publish a new case study, and later deploy to their Contabo VPS—all from an owner-friendly secure CMS.

The public website should have **three unmistakable moments**: the oversized SHARV DALAL hero, beautifully composed real project case studies, and the Engineering Constellation. Everything else should quietly support those moments.

**Build it from zero. Use the four images for aesthetics and this document for behavior. No legacy assumptions.**

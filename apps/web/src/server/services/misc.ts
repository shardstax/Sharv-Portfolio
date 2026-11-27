import 'server-only';
import { sql } from '../db';
import { fail, isUuid } from '../http';
import {
  articleSchema,
  educationSchema,
  experienceSchema,
  profileSchema,
  projectSchema,
  shape,
  siteConfigSchema,
  skillCategorySchema,
  skillSchema,
  validate,
} from '../validation';
import { actorId, audit, publishedSiteConfig } from './content';
import { publishedProjects } from './projects';
import { publishedSection, publishedSkills } from './sections';

type Tx = typeof sql;
const asTx = (tx: unknown) => tx as Tx;

// ---------------------------------------------------------------- revisions

const KINDS: Record<string, [string, Parameters<typeof validate>[0]]> = {
  profile: ['PROFILE', profileSchema],
  'site-config': ['SITE_CONFIG', siteConfigSchema],
  projects: ['PROJECT', projectSchema],
  experience: ['EXPERIENCE', experienceSchema],
  skills: ['SKILL_CATEGORY', skillCategorySchema],
  skill: ['SKILL', skillSchema],
  education: ['EDUCATION', educationSchema],
  articles: ['ARTICLE', articleSchema],
};

async function revisionEntry(kind: string, identifier: string, tx: Tx = sql) {
  const spec = KINDS[kind];
  if (!spec) fail(404);
  if (kind === 'profile' || kind === 'site-config') {
    if (identifier !== 'singleton') fail(404);
    const [row] = await tx`SELECT id FROM content_entry WHERE kind = ${spec[0]}`;
    return row.id as string;
  }
  if (!isUuid(identifier)) fail(404);
  const [row] = await tx`SELECT id FROM content_entry WHERE id = ${identifier} AND kind = ${spec[0]}`;
  if (!row) fail(404);
  return row.id as string;
}

export async function revisionHistory(kind: string, identifier: string) {
  const entry = await revisionEntry(kind, identifier);
  return (
    await sql`SELECT r.id, r.version, r.created_at, (r.id = e.published_revision_id) AS published
    FROM content_revision r JOIN content_entry e ON e.id = r.entry_id WHERE e.id = ${entry} ORDER BY r.version DESC LIMIT 100`
  ).map((r) => ({
    id: r.id as string,
    version: r.version as number,
    createdAt: (r.created_at as Date).toISOString(),
    published: !!r.published,
  }));
}

export async function restoreRevision(
  kind: string,
  identifier: string,
  body: { revisionId?: unknown; version?: unknown },
  email: string,
) {
  if (!isUuid(body.revisionId) || typeof body.version !== 'number' || body.version < 1) fail(400);
  let next = 0;
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const entry = await revisionEntry(kind, identifier, tx);
    const [row] =
      await tx`SELECT r.version, e.deleted_at FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.id = ${entry} FOR UPDATE OF e`;
    if (row.deleted_at !== null || row.version !== body.version) fail(409);
    const [source] =
      await tx`SELECT payload FROM content_revision WHERE id = ${body.revisionId as string} AND entry_id = ${entry}`;
    if (!source) fail(404);
    let payload: unknown;
    try {
      payload = validate(KINDS[kind][1], source.payload);
    } catch {
      return fail(400, 'Revision is incompatible with the current schema');
    }
    const actor = await actorId(tx, email);
    [{ next }] = await tx`SELECT max(version) + 1 AS next FROM content_revision WHERE entry_id = ${entry}`;
    const revision = crypto.randomUUID();
    await tx`INSERT INTO content_revision(id, entry_id, version, payload, created_by) VALUES (${revision}, ${entry}, ${next}, ${tx.json(payload as never)}, ${actor})`;
    await tx`UPDATE content_entry SET draft_revision_id = ${revision} WHERE id = ${entry}`;
    await audit(tx, actor, 'RESTORE_REVISION', entry);
  });
  return { version: next };
}

// ---------------------------------------------------------------- audit

export async function auditEvents(page: number) {
  if (page < 0 || page > 100000) fail(400);
  // Name each event after the item it touched (its draft or published title), so the log says which project changed.
  return (
    await sql`SELECT a.id, a.action, a.entry_id, a.target_kind, a.target_id, a.created_at,
      COALESCE(r.payload->>'title', r.payload->>'name') AS entry_title
    FROM admin_audit_event a
    LEFT JOIN content_entry e ON e.id = a.entry_id
    LEFT JOIN content_revision r ON r.id = COALESCE(e.draft_revision_id, e.published_revision_id)
    ORDER BY a.created_at DESC LIMIT 50 OFFSET ${page * 50}`
  ).map((r) => ({
    id: r.id,
    action: r.action,
    entryId: r.entry_id ?? null,
    entryTitle: r.entry_title ?? null,
    targetKind: r.target_kind ?? null,
    targetId: r.target_id ?? null,
    createdAt: (r.created_at as Date).toISOString(),
  }));
}

// ---------------------------------------------------------------- journal

async function requireJournal() {
  if (!(await publishedSiteConfig()).sections.some((s) => s.key === 'journal' && s.enabled)) fail(404);
}

export async function journalPage(page: number, size: number) {
  await requireJournal();
  if (page < 0 || page > 100000 || size < 1 || size > 50) fail(400);
  const rows =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'ARTICLE' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id LIMIT ${size + 1} OFFSET ${page * size}`;
  if (!rows.length && page === 0) fail(404);
  const items = rows.slice(0, size).map((row) => {
    const a = shape(articleSchema, row.payload);
    return {
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      category: a.category,
      tags: a.tags,
      sortOrder: a.sortOrder,
      coverMediaId: a.coverMediaId ?? null,
      coverAlt: a.coverAlt ?? null,
    };
  });
  return { items, hasMore: rows.length > size };
}

export async function journalArticle(slug: string) {
  await requireJournal();
  const { articleBySlug } = await import('./sections');
  return articleBySlug(slug);
}

// ---------------------------------------------------------------- constellation & sitemap

export async function constellation() {
  if (!(await publishedSiteConfig()).sections.some((s) => s.key === 'constellation' && s.enabled)) fail(404);
  const projects = await publishedProjects();
  const known = new Map((await publishedSkills()).map((s) => [s.id, s]));
  const experience = (await publishedSection('experience')) as {
    organization: string;
    title: string;
    period: string;
    summary: string;
    skillIds: string[];
  }[];
  const related = projects.filter((p) => p.skillIds.some((id) => known.has(id)));
  const used = new Set<string>();
  related.forEach((p) => p.skillIds.filter((id) => known.has(id)).forEach((id) => used.add(id)));
  experience.forEach((e) => e.skillIds.filter((id) => known.has(id)).forEach((id) => used.add(id)));
  const nodes: {
    id: string;
    label: string;
    type: string;
    description: string;
    x: number;
    y: number;
    href: string | null;
  }[] = [];
  const edges: string[][] = [];
  const total = related.length + experience.length;
  let index = 0;
  for (const p of related) {
    const id = 'project:' + p.slug;
    nodes.push({
      id,
      label: p.title,
      type: 'project',
      description: p.summary,
      x: total < 2 ? 50 : 18 + (64 * index) / (total - 1),
      y: 48,
      href: '/projects/' + p.slug,
    });
    p.skillIds.filter((s) => known.has(s)).forEach((s) => edges.push([id, 'skill:' + s]));
    index++;
  }
  experience.forEach((e, i) => {
    const id = 'experience:' + i;
    nodes.push({
      id,
      label: e.organization,
      type: 'experience',
      description: `${e.title} | ${e.period}. ${e.summary}`,
      x: total < 2 ? 50 : 18 + (64 * index) / (total - 1),
      y: 68,
      href: null,
    });
    e.skillIds.filter((s) => known.has(s)).forEach((s) => edges.push([id, 'skill:' + s]));
    index++;
  });
  let j = 0;
  for (const id of used) {
    nodes.push({
      id: 'skill:' + id,
      label: known.get(id)!.name,
      type: 'technology',
      description: 'A published skill connected to real project and experience entries.',
      x: 8 + (84 * (j + 1)) / (used.size + 1),
      y: j % 2 === 0 ? 18 : 84,
      href: null,
    });
    j++;
  }
  if (!nodes.length) fail(404);
  return { nodes, edges };
}

export async function sitemapData() {
  const projects = (
    await sql`SELECT published_slug FROM content_entry WHERE kind = 'PROJECT' AND published_revision_id IS NOT NULL AND published_slug IS NOT NULL AND deleted_at IS NULL ORDER BY published_slug`
  ).map((r) => r.published_slug as string);
  const enabled = (await publishedSiteConfig()).sections.some((s) => s.key === 'journal' && s.enabled);
  const articles = enabled
    ? (
        await sql`SELECT published_slug FROM content_entry WHERE kind = 'ARTICLE' AND published_revision_id IS NOT NULL AND published_slug IS NOT NULL AND deleted_at IS NULL ORDER BY published_slug`
      ).map((r) => r.published_slug as string)
    : [];
  return { projects, articles };
}

import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql, type TxSql } from '../db';
import { fail } from '../http';
import { articleSchema, SECTION_SCHEMAS, shape, skillCategorySchema, validate } from '../validation';
import { actorId, audit, IMAGE_TYPES, mediaUsable, newRevision } from './content';

type Tx = typeof sql;
const asTx = (tx: unknown) => tx as TxSql;
type Kind = keyof typeof SECTION_SCHEMAS;
const DB_KINDS: Record<Kind, string> = {
  experience: 'EXPERIENCE',
  skills: 'SKILL_CATEGORY',
  education: 'EDUCATION',
  articles: 'ARTICLE',
  skill: 'SKILL',
};

function kindOf(name: string): Kind {
  if (!(name in DB_KINDS)) fail(404);
  return name as Kind;
}

export async function publishedSection(name: string) {
  const kind = kindOf(name);
  const rows =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = ${DB_KINDS[kind]} AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id`;
  return rows.map((row) => shape(SECTION_SCHEMAS[kind], row.payload));
}

export async function publishedCategories() {
  return (
    await sql`SELECT e.id, r.payload->>'name' AS name FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'SKILL_CATEGORY' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id`
  ).map((r) => ({ id: r.id as string, name: r.name as string }));
}

export async function publishedSkills() {
  return (
    await sql`SELECT e.id, r.payload->>'name' AS name, (r.payload->>'categoryId')::uuid AS category_id
    FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    JOIN content_entry c ON c.id = (r.payload->>'categoryId')::uuid AND c.kind = 'SKILL_CATEGORY' AND c.published_revision_id IS NOT NULL AND c.deleted_at IS NULL
    WHERE e.kind = 'SKILL' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id`
  ).map((r) => ({ id: r.id as string, name: r.name as string, categoryId: r.category_id as string }));
}

export async function allPublished() {
  const skills = await publishedSkills();
  const categories = (
    await sql`SELECT e.id, r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'SKILL_CATEGORY' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id`
  ).map((row) => {
    const c = shape(skillCategorySchema, row.payload);
    const members = skills.filter((s) => s.categoryId === row.id);
    return {
      name: c.name,
      description: c.description ?? '',
      icon: c.icon,
      skills: members.map((m) => m.name),
      skillDetails: members,
    };
  });
  return {
    experience: await publishedSection('experience'),
    skills: categories,
    education: await publishedSection('education'),
  };
}

const TITLE = sql`lower(COALESCE(r.payload->>'title', r.payload->>'name', r.payload->>'institution', ''))`;
const DRAFT_COLUMNS = sql`e.id, r.payload, r.version, (e.published_revision_id IS NOT NULL) AS published, (e.deleted_at IS NOT NULL) AS deleted, (e.published_slug IS NOT NULL) AS slug_locked, (e.draft_revision_id IS DISTINCT FROM e.published_revision_id) AS unpublished`;

function draftRow(kind: Kind, row: Record<string, unknown>) {
  return {
    id: row.id as string,
    item: shape(SECTION_SCHEMAS[kind], row.payload),
    version: row.version as number,
    published: !!row.published,
    deleted: !!row.deleted,
    slugLocked: !!row.slug_locked,
    unpublished: !!row.unpublished,
  };
}

export async function sectionDrafts(name: string, page: number, search: string, sort: string) {
  const kind = kindOf(name);
  if (page < 0 || page > 100000 || search.length > 100 || !['order', 'name'].includes(sort)) fail(400);
  const ordering =
    sort === 'name' ? sql`${TITLE}, e.id` : sql`COALESCE((r.payload->>'sortOrder')::int, 0), e.id`;
  const rows =
    await sql`SELECT ${DRAFT_COLUMNS} FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id
    WHERE e.kind = ${DB_KINDS[kind]} AND ${TITLE} LIKE ${'%' + search.toLowerCase() + '%'} ORDER BY ${ordering} LIMIT 50 OFFSET ${page * 50}`;
  return rows.map((row) => draftRow(kind, row));
}

async function sectionDraft(name: string, id: string, tx: Tx = sql) {
  const kind = kindOf(name);
  const [row] =
    await tx`SELECT ${DRAFT_COLUMNS} FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = ${DB_KINDS[kind]} AND e.id = ${id}`;
  if (!row) fail(404);
  return draftRow(kind, row);
}

function checked(kind: Kind, item: unknown) {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) fail(400, 'Invalid section data');
  return validate(SECTION_SCHEMAS[kind], item);
}

export async function createSection(name: string, item: unknown, email: string) {
  const kind = kindOf(name);
  const payload = checked(kind, item);
  const id = randomUUID();
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const actor = await actorId(tx, email);
    await tx`INSERT INTO content_entry(id, kind) VALUES (${id}, ${DB_KINDS[kind]})`;
    await newRevision(tx, id, 1, payload, actor);
    await audit(tx, actor, 'CREATE_DRAFT', id);
  });
  return sectionDraft(name, id);
}

async function locked(tx: Tx, kind: Kind, id: string) {
  const [row] =
    await tx`SELECT e.deleted_at, r.version, e.published_slug FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id
    WHERE e.kind = ${DB_KINDS[kind]} AND e.id = ${id} FOR UPDATE OF e`;
  if (!row) fail(404);
  return {
    version: row.version as number,
    deleted: row.deleted_at !== null,
    slug: row.published_slug as string | null,
  };
}

export async function saveSection(name: string, id: string, item: unknown, version: number, email: string) {
  const kind = kindOf(name);
  const payload = checked(kind, item);
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const row = await locked(tx, kind, id);
    if (row.version !== version || row.deleted) fail(409);
    if (kind === 'articles' && row.slug && row.slug !== (payload as { slug: string }).slug)
      fail(409, 'Published article slugs cannot yet be changed');
    const actor = await actorId(tx, email);
    await newRevision(tx, id, version + 1, payload, actor);
    await audit(tx, actor, 'SAVE_DRAFT', id);
  });
  return sectionDraft(name, id);
}

export async function sectionAction(
  name: string,
  id: string,
  version: number,
  action: string,
  email: string,
) {
  const kind = kindOf(name);
  if (!['publish', 'unpublish', 'delete', 'restore'].includes(action)) fail(404);
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const row = await locked(tx, kind, id);
    if (row.version !== version) fail(409);
    if (action === 'restore' ? !row.deleted : row.deleted) fail(409);
    const unique = async (statement: (sp: Tx) => Promise<unknown>, message: string) => {
      try {
        await tx.savepoint((sp) => statement(asTx(sp)));
      } catch (error) {
        if ((error as { code?: string }).code === '23505') fail(409, message);
        throw error;
      }
    };
    if (action === 'publish') {
      const item = (await sectionDraft(name, id, tx)).item as Record<string, unknown>;
      if (kind === 'skill') {
        const [{ count }] =
          await tx`SELECT count(*)::int AS count FROM content_entry WHERE id = ${item.categoryId as string} AND kind = 'SKILL_CATEGORY' AND published_revision_id IS NOT NULL AND deleted_at IS NULL`;
        if (count !== 1) fail(400, 'Publish the skill category first');
      }
      if (kind === 'articles') {
        const article = shape(articleSchema, item);
        const media = [
          ...(article.coverMediaId ? [article.coverMediaId] : []),
          ...article.attachments.map((a) => a.id),
        ];
        for (const mediaId of media)
          if (!(await mediaUsable(tx, mediaId, IMAGE_TYPES))) fail(400, 'Article image not found');
        if (row.slug && row.slug !== article.slug) fail(409);
        await unique(
          (sp) =>
            sp`UPDATE content_entry SET published_revision_id = draft_revision_id, published_slug = ${article.slug}, published_at = now() WHERE id = ${id}`,
          'Article slug is already in use',
        );
      } else {
        await tx`UPDATE content_entry SET published_revision_id = draft_revision_id, published_at = now() WHERE id = ${id}`;
      }
    } else if (action === 'unpublish') {
      await tx`UPDATE content_entry SET published_revision_id = NULL, published_at = NULL WHERE id = ${id}`;
    } else if (action === 'delete') {
      await tx`UPDATE content_entry SET deleted_at = now() WHERE id = ${id}`;
    } else {
      await unique(
        (sp) => sp`UPDATE content_entry SET deleted_at = NULL WHERE id = ${id}`,
        'Slug is already in use',
      );
    }
    await audit(tx, await actorId(tx, email), action.toUpperCase(), id);
  });
  return sectionDraft(name, id);
}

export async function articleBySlug(slug: string) {
  const [row] =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'ARTICLE' AND e.published_slug = ${slug} AND e.deleted_at IS NULL`;
  if (!row) fail(404);
  return shape(articleSchema, row.payload);
}

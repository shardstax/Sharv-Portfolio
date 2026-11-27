import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql, type TxSql } from '../db';
import { fail } from '../http';
import { projectSchema, shape, validate, type ProjectData } from '../validation';
import { actorId, audit, IMAGE_TYPES, mediaUsable, newRevision } from './content';

type Tx = typeof sql;
const asTx = (tx: unknown) => tx as TxSql;

export async function publishedProjects(): Promise<ProjectData[]> {
  const rows =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'PROJECT' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int, 0), e.id`;
  return rows.map((row) => shape(projectSchema, row.payload));
}

export async function publishedProject(slug: string): Promise<ProjectData> {
  const [row] =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id
    WHERE e.kind = 'PROJECT' AND e.published_slug = ${slug} AND e.deleted_at IS NULL`;
  if (!row) fail(404);
  return shape(projectSchema, row.payload);
}

function draftRow(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    project: shape(projectSchema, row.payload),
    version: row.version as number,
    published: !!row.published,
    deleted: !!row.deleted,
    slugLocked: !!row.slug_locked,
  };
}

const DRAFT_COLUMNS = sql`e.id, r.payload, r.version, (e.published_revision_id IS NOT NULL) AS published, (e.deleted_at IS NOT NULL) AS deleted, (e.published_slug IS NOT NULL) AS slug_locked`;

export async function projectDrafts(page: number, search: string, sort: string) {
  if (page < 0 || page > 100000 || search.length > 100 || !['order', 'name'].includes(sort)) fail(400);
  const ordering =
    sort === 'name'
      ? sql`lower(r.payload->>'title'), e.id`
      : sql`COALESCE((r.payload->>'sortOrder')::int, 0), e.id`;
  const rows =
    await sql`SELECT ${DRAFT_COLUMNS} FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id
    WHERE e.kind = 'PROJECT' AND lower(r.payload->>'title') LIKE ${'%' + search.toLowerCase() + '%'} ORDER BY ${ordering} LIMIT 50 OFFSET ${page * 50}`;
  return rows.map(draftRow);
}

export async function projectDraft(id: string, tx: Tx = sql) {
  const [row] =
    await tx`SELECT ${DRAFT_COLUMNS} FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'PROJECT' AND e.id = ${id}`;
  if (!row) fail(404);
  return draftRow(row);
}

async function locked(tx: Tx, id: string) {
  const [row] =
    await tx`SELECT e.published_slug, e.deleted_at, r.version FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id
    WHERE e.kind = 'PROJECT' AND e.id = ${id} FOR UPDATE OF e`;
  if (!row) fail(404);
  return {
    version: row.version as number,
    slug: row.published_slug as string | null,
    deleted: row.deleted_at !== null,
  };
}

export async function createProject(input: unknown, email: string) {
  const project = validate(projectSchema, input);
  const id = randomUUID();
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const actor = await actorId(tx, email);
    await tx`INSERT INTO content_entry(id, kind) VALUES (${id}, 'PROJECT')`;
    await newRevision(tx, id, 1, project, actor);
    await audit(tx, actor, 'CREATE_DRAFT', id);
  });
  return projectDraft(id);
}

export async function saveProject(id: string, input: unknown, expected: number, email: string) {
  const project = validate(projectSchema, input, 'project.');
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const row = await locked(tx, id);
    if (row.deleted || row.version !== expected) fail(409);
    if (row.slug && row.slug !== project.slug) fail(409, 'Published project slugs cannot yet be changed');
    const actor = await actorId(tx, email);
    await newRevision(tx, id, expected + 1, project, actor);
    await audit(tx, actor, 'SAVE_DRAFT', id);
  });
  return projectDraft(id);
}

export async function projectAction(id: string, action: string, expected: number, email: string) {
  if (!['publish', 'unpublish', 'delete', 'restore'].includes(action)) fail(404);
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const row = await locked(tx, id);
    if (row.version !== expected) fail(409);
    if (action === 'restore' ? !row.deleted : row.deleted) fail(409);
    if (action === 'publish') {
      const p = (await projectDraft(id, tx)).project;
      for (const skillId of p.skillIds) {
        const [{ count }] =
          await tx`SELECT count(*)::int AS count FROM content_entry s JOIN content_revision r ON r.id = s.published_revision_id
          JOIN content_entry c ON c.id = (r.payload->>'categoryId')::uuid AND c.kind = 'SKILL_CATEGORY' AND c.published_revision_id IS NOT NULL AND c.deleted_at IS NULL
          WHERE s.id = ${skillId} AND s.kind = 'SKILL' AND s.deleted_at IS NULL`;
        if (count !== 1) fail(400, 'Publish the referenced skills and categories first');
      }
      if (p.coverMediaId && !(await mediaUsable(tx, p.coverMediaId, IMAGE_TYPES)))
        fail(400, 'Cover image not found');
      for (const image of p.gallery)
        if (!(await mediaUsable(tx, image.id, IMAGE_TYPES))) fail(400, 'Gallery image not found');
      if (row.slug && row.slug !== p.slug) fail(409);
      try {
        await tx.savepoint(
          (sp) =>
            sp`UPDATE content_entry SET published_revision_id = draft_revision_id, published_slug = ${p.slug}, published_at = now() WHERE id = ${id}`,
        );
      } catch (error) {
        if ((error as { code?: string }).code === '23505') fail(409, 'Project slug is already in use');
        throw error;
      }
    } else if (action === 'unpublish') {
      await tx`UPDATE content_entry SET published_revision_id = NULL, published_at = NULL WHERE id = ${id}`;
    } else if (action === 'delete') {
      await tx`UPDATE content_entry SET deleted_at = now() WHERE id = ${id}`;
    } else {
      try {
        await tx.savepoint((sp) => sp`UPDATE content_entry SET deleted_at = NULL WHERE id = ${id}`);
      } catch (error) {
        if ((error as { code?: string }).code === '23505') fail(409, 'Project slug is already in use');
        throw error;
      }
    }
    await audit(tx, await actorId(tx, email), action.toUpperCase(), id);
  });
  return projectDraft(id);
}

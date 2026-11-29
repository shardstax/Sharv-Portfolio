import 'server-only';
import { STARTING_STORY } from '@/components/lab/story';
import { sql } from '../db';
import { fail, invalid } from '../http';
import { labSchema, shape, validate, type LabSettings } from '../validation';
import { actorId, audit, IMAGE_TYPES, newRevision } from './content';

type Tx = typeof sql;

function readLab(payload: unknown): LabSettings {
  const lab = shape(labSchema, payload);
  // Older revisions can bypass schema defaults when another stored field fails validation.
  return lab.story === undefined ? { ...lab, story: structuredClone(STARTING_STORY) } : lab;
}

export async function publishedLab(): Promise<LabSettings> {
  const [row] =
    await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id WHERE e.kind = 'LAB'`;
  if (!row) fail(404);
  return readLab(row.payload);
}

export async function labDraft() {
  const [row] =
    await sql`SELECT r.payload, r.version, (e.draft_revision_id = e.published_revision_id) AS published
    FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'LAB'`;
  if (!row) fail(404);
  return {
    lab: readLab(row.payload),
    version: row.version as number,
    published: !!row.published,
  };
}

async function lockDraft(tx: Tx, expected: number) {
  const [entry] = await tx`SELECT id, draft_revision_id FROM content_entry WHERE kind = 'LAB' FOR UPDATE`;
  if (!entry) fail(404);
  const [revision] =
    await tx`SELECT version, payload FROM content_revision WHERE id = ${entry.draft_revision_id}`;
  if (revision?.version !== expected) fail(409, 'The Lab draft changed elsewhere. Reload to continue.');
  return { id: entry.id as string, payload: revision.payload };
}

async function validateLabMedia(tx: Tx, lab: LabSettings) {
  const { frontMediaId, angleMediaId, depthMediaId } = lab.portrait;
  const references = {
    'lab.portrait.frontMediaId': frontMediaId,
    'lab.portrait.angleMediaId': angleMediaId,
    'lab.portrait.depthMediaId': depthMediaId,
  };
  const ids = [...new Set(Object.values(references).filter((id) => id !== null))];
  if (!ids.length) return;
  const rows =
    await tx`SELECT id FROM media_asset WHERE id IN ${tx(ids)} AND deleted_at IS NULL AND mime_type IN ${tx(IMAGE_TYPES)} ORDER BY id FOR UPDATE`;
  const images = new Set(rows.map((row) => row.id));
  const fields = Object.fromEntries(
    Object.entries(references)
      .filter(([, id]) => id !== null && !images.has(id))
      .map(([field]) => [field, 'Choose an uploaded PNG, JPEG, or WebP image']),
  );
  if (Object.keys(fields).length) invalid(fields);
}

export async function saveLab(payload: unknown, version: number, email: string) {
  const lab = validate(labSchema, payload, 'lab.');
  return sql.begin(async (raw) => {
    const tx = raw as unknown as Tx;
    const { id } = await lockDraft(tx, version);
    await validateLabMedia(tx, lab);
    const actor = await actorId(tx, email);
    await newRevision(tx, id, version + 1, lab, actor);
    await audit(tx, actor, 'SAVE_DRAFT', id);
    return { lab, version: version + 1, published: false };
  });
}

export async function publishLab(version: number, email: string) {
  return sql.begin(async (raw) => {
    const tx = raw as unknown as Tx;
    const { id, payload } = await lockDraft(tx, version);
    const lab = validate(labSchema, payload, 'lab.');
    await validateLabMedia(tx, lab);
    const actor = await actorId(tx, email);
    await tx`UPDATE content_entry SET published_revision_id = draft_revision_id, published_at = now() WHERE id = ${id}`;
    await audit(tx, actor, 'PUBLISH', id);
    return { lab, version, published: true };
  });
}

import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { imageSize } from 'image-size';
import { PDFDocument } from 'pdf-lib';
import type { Fragment } from 'postgres';
import { sql } from '../db';
import { fail } from '../http';
import { actorId, audit, IMAGE_TYPES, publishedSiteConfig } from './content';

type Tx = typeof sql;
const asTx = (tx: unknown) => tx as Tx;
const root = () => resolve(process.env.MEDIA_STORAGE_DIR || './data/media');
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const labMediaReference = (id: string | Fragment) => sql`(
  ${id} IN (r.payload#>>'{portrait,frontMediaId}', r.payload#>>'{portrait,angleMediaId}', r.payload#>>'{portrait,depthMediaId}', r.payload->>'musicMediaId')
  OR r.payload->'beyond' @> jsonb_build_array(jsonb_build_object('mediaId', ${id}::text))
)`;

const ASSET_COLUMNS = sql`m.id, m.original_name, m.mime_type, m.size_bytes, m.width, m.height, m.alt_text, (m.deleted_at IS NOT NULL) AS deleted,
  (SELECT count(*) FROM content_revision r WHERE r.payload->>'coverMediaId' = m.id::text OR r.payload->>'resumeMediaId' = m.id::text
    OR r.payload->>'portraitMediaId' = m.id::text OR ${labMediaReference(sql`m.id::text`)}
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'gallery') = 'array' THEN r.payload->'gallery' ELSE '[]'::jsonb END) g WHERE g->>'id' = m.id::text)
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'attachments') = 'array' THEN r.payload->'attachments' ELSE '[]'::jsonb END) a WHERE a->>'id' = m.id::text)) AS usage_count`;

type Asset = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string;
  deleted: boolean;
  usageCount: number;
};
const asset = (r: Record<string, unknown>): Asset => ({
  id: r.id as string,
  originalName: r.original_name as string,
  mimeType: r.mime_type as string,
  sizeBytes: Number(r.size_bytes),
  width: (r.width as number | null) ?? null,
  height: (r.height as number | null) ?? null,
  altText: r.alt_text as string,
  deleted: !!r.deleted,
  usageCount: Number(r.usage_count),
});

export async function listMedia(page: number) {
  if (page < 0 || page > 100000) fail(400);
  return (
    await sql`SELECT ${ASSET_COLUMNS} FROM media_asset m ORDER BY m.created_at DESC LIMIT 50 OFFSET ${page * 50}`
  ).map(asset);
}

async function findMedia(id: string, tx: Tx = sql) {
  const [row] = await tx`SELECT ${ASSET_COLUMNS} FROM media_asset m WHERE m.id = ${id}`;
  if (!row) fail(404);
  return asset(row);
}

const validAlt = (alt: unknown): alt is string =>
  typeof alt === 'string' && alt.trim().length > 0 && alt.length <= 250;

export async function editAlt(id: string, alt: unknown, email: string) {
  if (!validAlt(alt)) fail(400);
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const result =
      await tx`UPDATE media_asset SET alt_text = ${alt as string} WHERE id = ${id} AND deleted_at IS NULL`;
    if (result.count !== 1) fail(404);
    await audit(tx, await actorId(tx, email), 'MEDIA_ALT', null, { kind: 'MEDIA', id });
  });
  return findMedia(id);
}

export async function removeMedia(id: string, email: string) {
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const rows = await tx`SELECT id FROM media_asset WHERE id = ${id} AND deleted_at IS NULL FOR UPDATE`;
    if (!rows.length) fail(404);
    if ((await findMedia(id, tx)).usageCount > 0) fail(409, 'Media is referenced by content history');
    await tx`UPDATE media_asset SET deleted_at = now() WHERE id = ${id}`;
    await audit(tx, await actorId(tx, email), 'MEDIA_REMOVE', null, { kind: 'MEDIA', id });
  });
}

export async function restoreMedia(id: string, email: string) {
  await sql.begin(async (raw) => {
    const tx = asTx(raw);
    const result =
      await tx`UPDATE media_asset SET deleted_at = NULL WHERE id = ${id} AND deleted_at IS NOT NULL`;
    if (result.count !== 1) fail(404);
    await audit(tx, await actorId(tx, email), 'MEDIA_RESTORE', null, { kind: 'MEDIA', id });
  });
  return findMedia(id);
}

/** Identifies a file by its leading bytes; the client-supplied name and type are never trusted. */
export function detect(bytes: Uint8Array) {
  const ascii = (from: number, to: number) => Buffer.from(bytes.subarray(from, to)).toString('latin1');
  if (
    bytes.length >= 8 &&
    bytes[0] === 137 &&
    ascii(1, 4) === 'PNG' &&
    bytes[4] === 13 &&
    bytes[5] === 10 &&
    bytes[6] === 26 &&
    bytes[7] === 10
  )
    return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (bytes.length >= 5 && ascii(0, 5) === '%PDF-') return 'application/pdf';
  // MP3: an ID3 tag, or straight into an MPEG audio frame (11 sync bits, layer III).
  if (bytes.length >= 3 && ascii(0, 3) === 'ID3') return 'audio/mpeg';
  if (bytes.length >= 2 && bytes[0] === 255 && (bytes[1] & 0xe6) === 0xe2) return 'audio/mpeg';
  if (bytes.length >= 12 && ascii(4, 8) === 'ftyp' && /^(M4A |M4B |mp42|isom)$/.test(ascii(8, 12)))
    return 'audio/mp4';
  return fail(415);
}

export async function uploadMedia(file: unknown, alt: unknown, email: string) {
  if (!(file instanceof File) || file.size === 0 || file.size > 15 * 1024 * 1024) fail(413);
  if (!validAlt(alt)) fail(400, 'Alt text is required');
  const upload = file as File;
  const bytes = new Uint8Array(await upload.arrayBuffer());
  const type = detect(bytes);
  if (type.startsWith('image/') && bytes.length > MAX_IMAGE_BYTES) fail(413);
  let width: number | null = null,
    height: number | null = null;
  if (type.startsWith('audio/')) {
    // Audio is served as uploaded; there is nothing to measure.
  } else if (type === 'application/pdf') {
    try {
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      const pages = doc.getPageCount();
      if (doc.isEncrypted || pages < 1 || pages > 100) fail(400, 'Invalid PDF');
    } catch (error) {
      if ((error as { status?: number }).status) throw error;
      fail(400, 'Invalid PDF');
    }
  } else {
    let size: { width?: number; height?: number };
    try {
      size = imageSize(bytes);
    } catch {
      return fail(415);
    }
    width = size.width ?? 0;
    height = size.height ?? 0;
    if (width < 1 || height < 1 || width * height > 40_000_000) fail(400, 'Image dimensions are invalid');
  }
  const id = randomUUID(),
    key = randomUUID();
  const original = (upload.name || 'upload').replace(/[\\/\p{Cc}]/gu, '_').slice(0, 200);
  const digest = createHash('sha256').update(bytes).digest('hex');
  await mkdir(root(), { recursive: true });
  const path = resolve(root(), key);
  await writeFile(path, bytes, { flag: 'wx' });
  try {
    await sql.begin(async (raw) => {
      const tx = asTx(raw);
      const actor = await actorId(tx, email);
      await tx`INSERT INTO media_asset(id, storage_key, original_name, mime_type, size_bytes, sha256, width, height, alt_text, uploaded_by)
               VALUES (${id}, ${key}, ${original}, ${type}, ${bytes.length}, ${digest}, ${width}, ${height}, ${alt as string}, ${actor})`;
      await audit(tx, actor, 'MEDIA_UPLOAD', null, { kind: 'MEDIA', id });
    });
  } catch (error) {
    await unlink(path).catch(() => {});
    throw error;
  }
  return {
    id,
    originalName: original,
    mimeType: type,
    sizeBytes: bytes.length,
    width,
    height,
    altText: alt as string,
    deleted: false,
    usageCount: 0,
  };
}

/** Public files are served only when published content references them. */
export async function isPublished(id: string) {
  const [{ direct }] =
    await sql`SELECT EXISTS (SELECT 1 FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id WHERE e.deleted_at IS NULL AND (
    (e.kind = 'PROJECT' AND (r.payload->>'coverMediaId' = ${id} OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'gallery') = 'array' THEN r.payload->'gallery' ELSE '[]'::jsonb END) g WHERE g->>'id' = ${id})))
    OR (e.kind = 'PROFILE' AND (r.payload->>'resumeMediaId' = ${id} OR r.payload->>'portraitMediaId' = ${id}))
    OR (e.kind = 'LAB' AND ${labMediaReference(id)}))) AS direct`;
  if (direct) return true;
  const config = await publishedSiteConfig();
  if (!config.sections.some((s) => s.key === 'journal' && s.enabled)) return false;
  const [{ article }] =
    await sql`SELECT EXISTS (SELECT 1 FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id WHERE e.kind = 'ARTICLE' AND e.deleted_at IS NULL AND (
    r.payload->>'coverMediaId' = ${id} OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'attachments') = 'array' THEN r.payload->'attachments' ELSE '[]'::jsonb END) a WHERE a->>'id' = ${id}))) AS article`;
  return !!article;
}

export async function readMediaFile(id: string, imageOnly = false) {
  const [row] =
    await sql`SELECT storage_key, mime_type, size_bytes FROM media_asset WHERE id = ${id} AND deleted_at IS NULL`;
  if (!row) fail(404);
  const mimeType = row.mime_type as string;
  if (imageOnly && !IMAGE_TYPES.includes(mimeType)) fail(400, 'Choose an uploaded PNG, JPEG, or WebP image');
  if (imageOnly && Number(row.size_bytes) > MAX_IMAGE_BYTES) fail(413, 'The image is too large');
  let bytes;
  try {
    bytes = await readFile(resolve(root(), row.storage_key));
  } catch {
    return fail(404);
  }
  if (imageOnly && bytes.length > MAX_IMAGE_BYTES) fail(413, 'The image is too large');
  return { bytes, mimeType };
}

export async function mediaFile(id: string, published: boolean) {
  const { bytes, mimeType } = await readMediaFile(id);
  return new Response(bytes, {
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': mimeType === 'application/pdf' ? 'attachment' : 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': published ? 'no-cache' : 'no-store',
    },
  });
}

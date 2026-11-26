import 'server-only';
import {randomUUID} from 'node:crypto';
import {sql} from '../db';
import {fail} from '../http';
import {profileSchema, siteConfigSchema, shape, validate, type ProfileData, type SiteConfigData} from '../validation';

type Tx = typeof sql;

export async function actorId(tx: Tx, email: string): Promise<string> {
  const [row] = await tx`SELECT id FROM admin_user WHERE email = ${email}`;
  if (!row) fail(401);
  return row.id;
}

export async function audit(tx: Tx, actor: string, action: string, entry: string | null, target?: {kind: string; id: string}) {
  await tx`INSERT INTO admin_audit_event(id, actor_id, action, entry_id, target_kind, target_id)
           VALUES (${randomUUID()}, ${actor}, ${action}, ${entry}, ${target?.kind ?? null}, ${target?.id ?? null})`;
}

/** Inserts a new draft revision for an entry and points the entry at it. */
export async function newRevision(tx: Tx, entry: string, version: number, payload: unknown, actor: string | null) {
  const revision = randomUUID();
  await tx`INSERT INTO content_revision(id, entry_id, version, payload, created_by) VALUES (${revision}, ${entry}, ${version}, ${tx.json(payload as never)}, ${actor})`;
  await tx`UPDATE content_entry SET draft_revision_id = ${revision} WHERE id = ${entry}`;
}

// ---------------------------------------------------------------- profile

export async function publishedProfile(): Promise<ProfileData> {
  const [row] = await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id WHERE e.kind = 'PROFILE'`;
  if (!row) fail(404);
  return shape(profileSchema, row.payload);
}

export async function profileDraft() {
  const [row] = await sql`SELECT r.payload, r.version, (e.draft_revision_id = e.published_revision_id) AS published
    FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'PROFILE'`;
  return {profile: shape(profileSchema, row.payload), version: row.version as number, published: !!row.published};
}

export async function saveProfile(input: unknown, expected: number, email: string) {
  const profile = validate(profileSchema, input, 'profile.');
  await sql.begin(async tx => {
    const [row] = await tx`SELECT e.id, r.version FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'PROFILE' FOR UPDATE OF e`;
    if (row.version !== expected) fail(409, 'The draft changed elsewhere. Reload before saving.');
    const actor = await actorId(tx as unknown as Tx, email);
    await newRevision(tx as unknown as Tx, row.id, expected + 1, profile, actor);
    await audit(tx as unknown as Tx, actor, 'SAVE_DRAFT', row.id);
  });
  return profileDraft();
}

export async function publishProfile(expected: number, email: string) {
  await sql.begin(async tx => {
    const t = tx as unknown as Tx;
    const [row] = await tx`SELECT e.id, r.version, r.payload FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'PROFILE' FOR UPDATE OF e`;
    if (row.version !== expected) fail(409, 'The draft changed elsewhere. Reload before publishing.');
    let profile: ProfileData;
    try { profile = validate(profileSchema, row.payload); } catch { return fail(400, 'Complete the profile before publishing'); }
    if (profile.resumeMediaId && !(await mediaUsable(t, profile.resumeMediaId, ['application/pdf']))) fail(400, 'Resume must be an uploaded PDF');
    if (profile.portraitMediaId && !(await mediaUsable(t, profile.portraitMediaId, IMAGE_TYPES))) fail(400, 'Portrait must be an uploaded image');
    const actor = await actorId(t, email);
    await tx`UPDATE content_entry SET published_revision_id = draft_revision_id, published_at = now() WHERE id = ${row.id}`;
    await audit(t, actor, 'PUBLISH', row.id);
  });
  return profileDraft();
}

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export async function mediaUsable(tx: Tx, id: string, types: string[]) {
  const rows = await tx`SELECT 1 FROM media_asset WHERE id = ${id} AND deleted_at IS NULL AND mime_type IN ${tx(types)} FOR UPDATE`;
  return rows.length === 1;
}

// ---------------------------------------------------------------- site configuration

export async function publishedSiteConfig(): Promise<SiteConfigData> {
  const [row] = await sql`SELECT r.payload FROM content_entry e JOIN content_revision r ON r.id = e.published_revision_id WHERE e.kind = 'SITE_CONFIG'`;
  return shape(siteConfigSchema, row.payload);
}

export async function siteConfigDraft() {
  const [row] = await sql`SELECT r.payload, r.version, (e.draft_revision_id = e.published_revision_id) AS published
    FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'SITE_CONFIG'`;
  return {config: shape(siteConfigSchema, row.payload), version: row.version as number, published: !!row.published};
}

export async function saveSiteConfig(input: unknown, expected: number, email: string) {
  const config = validate(siteConfigSchema, input, 'config.');
  await sql.begin(async tx => {
    const t = tx as unknown as Tx;
    const [row] = await tx`SELECT e.id, r.version FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'SITE_CONFIG' FOR UPDATE OF e`;
    if (row.version !== expected) fail(409);
    const demo = config.satelliteDemo;
    if (demo) {
      const sizes = await tx`SELECT width, height FROM media_asset WHERE id IN (${demo.beforeId}, ${demo.afterId}) AND deleted_at IS NULL AND mime_type IN ${tx(IMAGE_TYPES)} ORDER BY id FOR UPDATE`;
      if (sizes.length !== 2 || sizes[0].width !== sizes[1].width || sizes[0].height !== sizes[1].height) fail(400, 'Select two distinct images with matching dimensions');
    }
    const actor = await actorId(t, email);
    await newRevision(t, row.id, expected + 1, config, actor);
    await audit(t, actor, 'SAVE_DRAFT', row.id);
  });
  return siteConfigDraft();
}

export async function publishSiteConfig(expected: number, email: string) {
  await sql.begin(async tx => {
    const t = tx as unknown as Tx;
    const [row] = await tx`SELECT e.id, r.version FROM content_entry e JOIN content_revision r ON r.id = e.draft_revision_id WHERE e.kind = 'SITE_CONFIG' FOR UPDATE OF e`;
    if (row.version !== expected) fail(409);
    const actor = await actorId(t, email);
    await tx`UPDATE content_entry SET published_revision_id = draft_revision_id, published_at = now() WHERE id = ${row.id}`;
    await audit(t, actor, 'PUBLISH', row.id);
  });
  return siteConfigDraft();
}

export async function sectionEnabled(key: string) {
  return (await publishedSiteConfig()).sections.some(s => s.key === key && s.enabled);
}

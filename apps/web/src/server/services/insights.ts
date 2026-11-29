import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql } from '../db';
import { ApiError, clientIp, fail, isUuid } from '../http';
import { loadSession } from '../auth';
import {
  allowEvent,
  checkContact,
  cleanPath,
  cleanTarget,
  deviceOf,
  isBot,
  referrerHost,
  visitorId,
  type EventKind,
} from '../analytics-core';

// ---------------------------------------------------------------- analytics

const secret = () => process.env.ANALYTICS_SALT || process.env.DATABASE_PASSWORD || 'portfolio';
const trackHits = new Map<string, number[]>();

/**
 * Records one event for an anonymous visitor. Bots, the signed-in owner and visitors sending
 * "Do Not Track" are skipped. Failures never reach the visitor.
 */
export async function record(
  request: Request,
  kind: EventKind,
  input: { path?: unknown; target?: unknown; referrer?: unknown } = {},
) {
  try {
    const ua = request.headers.get('user-agent') ?? '';
    if (isBot(ua) || request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return;
    if ((await loadSession(request))?.userId) return;
    const visitor = visitorId(secret(), clientIp(request), ua);
    if (!allowEvent(trackHits, visitor, Date.now(), 240, 60 * 60 * 1000)) return;
    const host = new URL(request.url).hostname;
    const path =
      cleanPath(input.path) || cleanPath(new URL(request.headers.get('referer') || request.url).pathname);
    await sql`INSERT INTO analytics_event(kind, path, target, referrer, device, visitor)
      VALUES (${kind}, ${path}, ${cleanTarget(kind, input.target)}, ${referrerHost(String(input.referrer ?? ''), host)}, ${deviceOf(ua)}, ${visitor})`;
  } catch (error) {
    console.error('Could not record analytics event', error);
  }
}

/** Beacon from the public site: page views, clicks on outside links and moments in the Lab. */
export async function track(request: Request, body: Record<string, unknown>) {
  const kind = String(body.kind ?? '') as EventKind;
  if (kind !== 'pageview' && kind !== 'outbound' && kind !== 'lab') fail(400);
  if (kind === 'lab' && !cleanTarget(kind, body.target)) fail(400);
  await record(request, kind, body);
}

let lastCleanup = 0;
const days = (range: number) => (Number.isInteger(range) && range >= 1 && range <= 365 ? range : fail(400));

export async function summary(range: number) {
  const span = days(range);
  if (Date.now() - lastCleanup > 24 * 60 * 60 * 1000) {
    lastCleanup = Date.now();
    await sql`DELETE FROM analytics_event WHERE created_at < now() - interval '400 days'`;
  }
  const since = sql`now() - make_interval(days => ${span})`;
  const before = sql`now() - make_interval(days => ${span * 2})`;
  const count = (rows: Record<string, unknown>[]) =>
    rows.map((r) => ({ label: String(r.label), count: Number(r.count), visitors: Number(r.visitors ?? 0) }));

  const [totals] = await sql`SELECT
      count(DISTINCT visitor) FILTER (WHERE kind = 'pageview') AS visitors,
      count(*) FILTER (WHERE kind = 'pageview') AS pageviews,
      count(*) FILTER (WHERE kind = 'resume') AS resume,
      count(*) FILTER (WHERE kind = 'ask') AS ask,
      count(*) FILTER (WHERE kind = 'contact') AS contact,
      count(*) FILTER (WHERE kind = 'outbound') AS outbound
    FROM analytics_event WHERE created_at >= ${since}`;
  const [previous] =
    await sql`SELECT count(DISTINCT visitor) FILTER (WHERE kind = 'pageview') AS visitors, count(*) FILTER (WHERE kind = 'pageview') AS pageviews
    FROM analytics_event WHERE created_at >= ${before} AND created_at < ${since}`;
  const daily = await sql`SELECT to_char(d, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM analytics_event e WHERE e.kind = 'pageview' AND e.created_at >= d AND e.created_at < d + interval '1 day') AS pageviews,
      (SELECT count(DISTINCT visitor) FROM analytics_event e WHERE e.kind = 'pageview' AND e.created_at >= d AND e.created_at < d + interval '1 day') AS visitors
    FROM generate_series(date_trunc('day', now()) - make_interval(days => ${span - 1}), date_trunc('day', now()), interval '1 day') AS d ORDER BY d`;
  const pages =
    await sql`SELECT path AS label, count(*) AS count, count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'pageview' AND created_at >= ${since} GROUP BY path ORDER BY count DESC LIMIT 10`;
  const projects =
    await sql`SELECT substring(path from 11) AS label, count(*) AS count, count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'pageview' AND path LIKE '/projects/%' AND created_at >= ${since} GROUP BY path ORDER BY count DESC LIMIT 10`;
  const referrers =
    await sql`SELECT referrer AS label, count(*) AS count, count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'pageview' AND referrer <> '' AND created_at >= ${since} GROUP BY referrer ORDER BY count DESC LIMIT 10`;
  const devices = await sql`SELECT device AS label, count(DISTINCT visitor) AS count FROM analytics_event
    WHERE kind = 'pageview' AND created_at >= ${since} GROUP BY device ORDER BY count DESC`;
  const links =
    await sql`SELECT target AS label, count(*) AS count, count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'outbound' AND created_at >= ${since} GROUP BY target ORDER BY count DESC LIMIT 10`;
  const [lab] = await sql`SELECT count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'pageview' AND path = '/lab' AND created_at >= ${since}`;
  const labActions =
    await sql`SELECT target AS label, count(*) AS count, count(DISTINCT visitor) AS visitors FROM analytics_event
    WHERE kind = 'lab' AND created_at >= ${since} GROUP BY target ORDER BY count DESC LIMIT 60`;
  const questions =
    await sql`SELECT target, created_at FROM analytics_event WHERE kind = 'ask' AND created_at >= ${since} ORDER BY created_at DESC LIMIT 25`;

  const n = (v: unknown) => Number(v ?? 0);
  return {
    range: span,
    totals: {
      visitors: n(totals.visitors),
      pageviews: n(totals.pageviews),
      resume: n(totals.resume),
      ask: n(totals.ask),
      contact: n(totals.contact),
      outbound: n(totals.outbound),
    },
    previous: { visitors: n(previous.visitors), pageviews: n(previous.pageviews) },
    daily: daily.map((r) => ({ day: r.day as string, pageviews: n(r.pageviews), visitors: n(r.visitors) })),
    pages: count(pages),
    projects: count(projects),
    referrers: count(referrers),
    devices: count(devices),
    links: count(links),
    lab: { visitors: n(lab.visitors), actions: count(labActions) },
    questions: questions.map((r) => ({
      question: r.target as string,
      at: (r.created_at as Date).toISOString(),
    })),
  };
}

// ---------------------------------------------------------------- contact form

function sameOrigin(origin: string, request: Request) {
  try {
    return (
      new URL(origin).host ===
      (request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host)
    );
  } catch {
    return false;
  }
}

const contactHits = new Map<string, number[]>();
let contactDay = '',
  contactToday = 0;

export async function submitContact(request: Request, body: Record<string, unknown>) {
  const origin = request.headers.get('origin');
  if (origin && !sameOrigin(origin, request)) fail(403);
  const checked = checkContact(body);
  if (checked.spam) return;
  if (Object.keys(checked.errors).length) throw new ApiError(400, '', checked.errors);
  const now = Date.now();
  if (!allowEvent(contactHits, clientIp(request), now, 3, 10 * 60 * 1000))
    fail(429, 'You have sent a few messages already. Please try again a little later, or email directly.');
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== contactDay) {
    contactDay = today;
    contactToday = 0;
  }
  if (++contactToday > 50) fail(429, 'The inbox is busy today. Please email directly.');
  const { name, email, company, message } = checked.value;
  await sql`INSERT INTO contact_message(id, name, email, company, message) VALUES (${randomUUID()}, ${name}, ${email}, ${company}, ${message})`;
  await record(request, 'contact');
  void notify(checked.value);
}

/** Optional e-mail alert through Resend when RESEND_API_KEY and CONTACT_NOTIFY_TO are set. */
async function notify(m: { name: string; email: string; company: string | null; message: string }) {
  const key = process.env.RESEND_API_KEY,
    to = process.env.CONTACT_NOTIFY_TO;
  if (!key || !to) return;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_NOTIFY_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [to],
        reply_to: m.email,
        subject: `New message from ${m.name}${m.company ? ` (${m.company})` : ''}`,
        text: `${m.message}\n\n— ${m.name} <${m.email}>${m.company ? `, ${m.company}` : ''}`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) console.error('Contact notification failed with status', r.status);
  } catch (error) {
    console.error('Contact notification failed', error);
  }
}

const message = (r: Record<string, unknown>) => ({
  id: r.id as string,
  name: r.name as string,
  email: r.email as string,
  company: (r.company as string | null) ?? null,
  message: r.message as string,
  createdAt: (r.created_at as Date).toISOString(),
  read: r.read_at !== null,
  archived: r.archived_at !== null,
});

export async function messages(box: string, page: number) {
  if (box !== 'inbox' && box !== 'archived') fail(400);
  if (page < 0 || page > 10000) fail(400);
  const rows =
    await sql`SELECT * FROM contact_message WHERE (archived_at IS NOT NULL) = ${box === 'archived'} ORDER BY created_at DESC LIMIT 31 OFFSET ${page * 30}`;
  const [{ unread }] =
    await sql`SELECT count(*) AS unread FROM contact_message WHERE read_at IS NULL AND archived_at IS NULL`;
  return { items: rows.slice(0, 30).map(message), hasMore: rows.length > 30, unread: Number(unread) };
}

export async function unreadCount() {
  const [{ unread }] =
    await sql`SELECT count(*) AS unread FROM contact_message WHERE read_at IS NULL AND archived_at IS NULL`;
  return Number(unread);
}

export async function messageAction(id: string, action: string) {
  if (!isUuid(id)) fail(400);
  const result =
    action === 'read'
      ? await sql`UPDATE contact_message SET read_at = COALESCE(read_at, now()) WHERE id = ${id}`
      : action === 'unread'
        ? await sql`UPDATE contact_message SET read_at = NULL WHERE id = ${id}`
        : action === 'archive'
          ? await sql`UPDATE contact_message SET archived_at = now(), read_at = COALESCE(read_at, now()) WHERE id = ${id}`
          : action === 'unarchive'
            ? await sql`UPDATE contact_message SET archived_at = NULL WHERE id = ${id}`
            : action === 'delete'
              ? await sql`DELETE FROM contact_message WHERE id = ${id}`
              : fail(404);
  if (result.count !== 1) fail(404);
}

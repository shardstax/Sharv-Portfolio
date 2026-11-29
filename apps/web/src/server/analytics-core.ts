/* Pure helpers for cookie-free analytics and the contact form (no I/O). Unit-tested in tests/backend-core.test.mjs. */
import { createHash } from 'node:crypto';

export const EVENT_KINDS = ['pageview', 'resume', 'ask', 'contact', 'outbound', 'lab'] as const;
/** A Lab event names a fixed action and a slug, never anything the visitor typed. */
const LAB_EVENT = /^(section|open|scatter|enter):[a-z0-9-]{1,80}$/;
export type EventKind = (typeof EVENT_KINDS)[number];

const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|pingdom|monitor|curl|wget|python-requests|httpclient|axios|node-fetch|go-http/i;
export const isBot = (userAgent: string) => !userAgent || BOT.test(userAgent);

export function deviceOf(userAgent: string) {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(userAgent)) return 'tablet';
  if (/mobi|iphone|android/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

/** Anonymous visitor id: changes every day, so visits cannot be linked across days, and no IP is stored. */
export function visitorId(secret: string, ip: string, userAgent: string, now = new Date()) {
  return createHash('sha256')
    .update(`${secret}|${now.toISOString().slice(0, 10)}|${ip}|${userAgent}`)
    .digest('hex')
    .slice(0, 32);
}

/** Only the host of an external referrer is kept (never the full URL, which can carry personal data). */
export function referrerHost(referrer: string, ownHost: string) {
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase();
    return host && host !== ownHost.replace(/^www\./, '').toLowerCase() ? host.slice(0, 120) : '';
  } catch {
    return '';
  }
}

/** Site paths only, without query strings or fragments. */
export function cleanPath(path: unknown) {
  const value = typeof path === 'string' ? path.split(/[?#]/)[0] : '';
  return /^\/[\w\-./]{0,199}$/.test(value) ? value : '';
}

export function cleanTarget(kind: EventKind, target: unknown) {
  const value = typeof target === 'string' ? target.trim() : '';
  if (kind === 'lab') return LAB_EVENT.test(value) ? value : '';
  if (kind === 'outbound') {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:'
        ? (url.protocol === 'mailto:' ? 'mailto:' : url.origin + url.pathname).slice(0, 300)
        : '';
    } catch {
      return '';
    }
  }
  return value.replace(/\s+/g, ' ').slice(0, 300);
}

/** Simple sliding-window limiter keyed by visitor. */
export function allowEvent(
  hits: Map<string, number[]>,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10000)
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] >= windowMs) hits.delete(k);
  return true;
}

export type ContactInput = { name: string; email: string; company: string | null; message: string };

/**
 * Validates a contact message. Returns field errors, or the cleaned message.
 * `spam` is true for submissions a person could not have made (hidden field filled, sent too quickly);
 * those are answered as if they succeeded and quietly dropped.
 */
export function checkContact(
  raw: Record<string, unknown>,
): { spam: true } | { spam: false; errors: Record<string, string>; value: ContactInput } {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  if (str(raw.website)) return { spam: true };
  const value = {
    name: str(raw.name).replace(/\s+/g, ' '),
    email: str(raw.email),
    company: str(raw.company).replace(/\s+/g, ' ') || null,
    message: str(raw.message),
  };
  const errors: Record<string, string> = {};
  if (!value.name) errors.name = 'Please add your name.';
  else if (value.name.length > 100) errors.name = 'Please keep the name under 100 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.email) || value.email.length > 254)
    errors.email = 'Please enter a valid email address.';
  if (value.company && value.company.length > 120) errors.company = 'Please keep this under 120 characters.';
  if (value.message.length < 10) errors.message = 'Please write a little more (at least 10 characters).';
  else if (value.message.length > 4000) errors.message = 'Please keep the message under 4000 characters.';
  else if ((value.message.match(/https?:\/\//gi) ?? []).length > 3)
    errors.message = 'Please include at most 3 links.';
  // A complete message sent within 2.5 seconds of opening the page was not typed by a person.
  // (Checked after the fields, so someone pressing Send on an empty form still sees what is missing.)
  const elapsed = Number(raw.elapsed);
  if (!Object.keys(errors).length && (!Number.isFinite(elapsed) || elapsed < 2500)) return { spam: true };
  return { spam: false, errors, value };
}

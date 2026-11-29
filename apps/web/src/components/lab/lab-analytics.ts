import { sendBeacon, trackingRefused } from '@/lib/beacon';

type LabAction = 'section' | 'open' | 'scatter' | 'enter';

const sent = new Set<string>();
const lastAt = new Map<string, number>();
/** Repeats of the same moment closer together than this are one moment (a long hold, a re-open). */
const REPEAT_MS = 5000;

/** Counts a visit to the Lab once per page load. */
export function labVisit() {
  if (trackingRefused() || sent.has('visit')) return;
  sent.add('visit');
  sendBeacon({ kind: 'pageview', path: '/lab', referrer: document.referrer });
}

/**
 * Notes a moment in the Lab: a section reached (once per visit), a project opened, a hold to
 * scatter or how the visitor entered. Only the action and a slug are sent.
 */
export function labMoment(action: LabAction, detail: string) {
  const target = `${action}:${detail
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .slice(0, 80)}`;
  if (trackingRefused()) return;
  if (action === 'section' || action === 'enter') {
    if (sent.has(target)) return;
    sent.add(target);
  } else {
    const now = performance.now();
    if (now - (lastAt.get(target) ?? -Infinity) < REPEAT_MS) return;
    lastAt.set(target, now);
  }
  sendBeacon({ kind: 'lab', target, path: '/lab' });
}

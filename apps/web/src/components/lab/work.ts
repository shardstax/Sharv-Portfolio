import type { ProjectSummary } from '@/lib/types';

export type LabWork = Pick<
  ProjectSummary,
  'title' | 'slug' | 'summary' | 'tags' | 'sourceUrl' | 'liveUrl' | 'coverMediaId' | 'coverAlt'
> & { story: { label: string; text: string }[] };

/** Short case-study blocks: the project's deep dive when it has one, otherwise its highlights. */
export function workCards(projects: ProjectSummary[]): LabWork[] {
  return projects.map((p) => {
    const dive = p.deepDive;
    const story = [
      dive?.problem && { label: 'Problem', text: dive.problem },
      dive?.design && { label: 'Approach', text: dive.design },
      dive?.results.length && { label: 'Result', text: dive.results.join(' ') },
    ].filter((block): block is { label: string; text: string } => !!block);
    const highlights = (p.highlights ?? []).slice(0, 3).map((text) => ({ label: 'Highlight', text }));
    return {
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      tags: p.tags.slice(0, 5),
      sourceUrl: p.sourceUrl,
      liveUrl: p.liveUrl ?? null,
      coverMediaId: p.coverMediaId ?? null,
      coverAlt: p.coverAlt ?? null,
      story: story.length ? story : highlights,
    };
  });
}

export function wrap(value: number, period: number) {
  return ((value % period) + period) % period;
}

/** The occurrence of this slot closest to the unwrapped playhead. */
export function nearestTurn(slot: number, position: number, period: number) {
  return slot + Math.round((position - slot) / period) * period;
}

export const orbitSize = (count: number) => (count ? count * Math.max(1, Math.ceil(7 / count)) : 0);

export function orbitAngle(position: number, slots: number) {
  return position * ((2 * Math.PI) / slots);
}

export function releasePosition(position: number, speed: number) {
  return Math.round(position + Math.max(-2, Math.min(2, speed * 0.18)));
}

export function glide(t: number) {
  if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
  return t < 0.5 ? 2 ** (20 * t - 11) : 1 - 2 ** (9 - 20 * t);
}

/** A stable pseudo-random generator seeded by a string, for per-project cover art. */
export function seeded(text: string) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Monogram for covers without an image: the initials of the first two words. */
export const monogram = (title: string) =>
  title
    .split(/[\s-]+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toUpperCase())
    .join('');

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

/** Wraps an index into 0..count-1, including negatives. */
export const wrap = (index: number, count: number) => ((index % count) + count) % count;

/** Signed distance from `position` to card `index` on a ring of `count`, in cards (-count/2..count/2]. */
export function ringOffset(index: number, position: number, count: number) {
  const d = wrap(index - position, count);
  return d > count / 2 ? d - count : d;
}

/** How a card sits on the ring at a given offset from the front. */
export function ringPose(offset: number, count: number) {
  const step = (Math.PI * 2) / Math.max(count, 5);
  const angle = offset * step;
  const away = Math.min(1, Math.abs(offset));
  return {
    angle,
    depth: Math.cos(angle),
    scale: 1 - 0.18 * Math.min(1.6, Math.abs(offset)),
    opacity: Math.max(0, 1 - 0.38 * Math.abs(offset)),
    blur: Math.abs(offset) < 0.5 ? 0 : 1.5 * away + Math.max(0, Math.abs(offset) - 1) * 2,
  };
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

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

export const boundPosition = (value: number, count: number) => Math.max(0, Math.min(value, count - 1));

// Half a viewport at either end lets the first and last projects settle in view.
export const scrollPosition = (distance: number, viewport: number, count: number) =>
  boundPosition(distance / Math.max(1, viewport) - 0.5, count);

export const projectScroll = (position: number, viewport: number, count: number) =>
  (boundPosition(position, count) + 0.5) * viewport;

export function elasticPosition(value: number, count: number) {
  const edge = boundPosition(value, count);
  const excess = value - edge;
  return edge + excess / (1 + 4 * Math.abs(excess));
}

export function releasePosition(value: number, speed: number, count: number) {
  return boundPosition(Math.round(value + Math.max(-1.5, Math.min(1.5, speed * 0.18))), count);
}

export function coverflowPose(offset: number) {
  const distance = Math.abs(offset);
  const arc = Math.atan(offset);
  return {
    x: Math.sin(arc),
    angle: -arc * 32,
    depth: (Math.cos(arc) - 1) * 520,
    scale: 1 - 0.14 * Math.min(1.6, distance),
    opacity: Math.max(0, 1 - 0.5 * distance),
    blur: Math.min(3, distance * 1.2),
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

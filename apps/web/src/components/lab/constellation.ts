import type { ProjectSummary, SkillCategory } from '@/lib/types';

export type LabProject = Pick<ProjectSummary, 'title' | 'slug' | 'tags' | 'skillIds'>;
export type Position = [number, number, number];
export type ProjectPoint = (point: Position) => { x: number; y: number; z: number };
export type Constellation = ReturnType<typeof buildConstellation>;

const turn = Math.PI * (3 - Math.sqrt(5));
const normalize = (name: string) => name.trim().toLowerCase();

export function buildConstellation(categories: SkillCategory[], projects: LabProject[]) {
  const catalog = categories.filter((category) => category.skills.length);
  const matches = projects.map((p) => ({
    title: p.title,
    slug: p.slug,
    tags: new Set(p.tags.map(normalize)),
    ids: new Set(p.skillIds),
  }));
  let index = 0;
  const clusters = catalog.map((category, group) => {
    const y = 1 - (2 * (group + 0.5)) / catalog.length;
    const ring = Math.sqrt(1 - y * y);
    const longitude = group * turn + 0.6;
    const sin = Math.sin(longitude),
      cos = Math.cos(longitude);
    const center: Position = [ring * sin, y, ring * cos];
    const cap = Math.min(1.1, 1.32 / Math.sqrt(catalog.length));
    const ids = new Map(category.skillDetails?.map((s) => [normalize(s.name), s.id]));
    const stars = category.skills.map((name, i) => {
      const theta = i * turn;
      const h = 1 - ((1 - Math.cos(cap)) * (i + 0.5)) / category.skills.length;
      const r = Math.sqrt(1 - h * h);
      const u = r * Math.cos(theta),
        v = r * Math.sin(theta);
      const point: Position = [
        center[0] * h + cos * u - y * sin * v,
        y * h + ring * v,
        center[2] * h - sin * u - y * cos * v,
      ];
      const key = normalize(name),
        id = ids.get(key);
      const used = matches
        .filter((p) => p.tags.has(key) || (!!id && p.ids.has(id)))
        .map(({ title, slug }) => ({ title, slug }));
      return { index: index++, group, name, point, projects: used, primary: false };
    });
    // Prefer published project usage, then Studio's ordering within the category.
    for (const star of [...stars].sort((a, b) => b.projects.length - a.projects.length).slice(0, 3))
      star.primary = true;
    return { name: category.name, center, tint: group / Math.max(1, catalog.length - 1), stars };
  });
  return { clusters, stars: clusters.flatMap((c) => c.stars) };
}

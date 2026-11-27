import type { PortfolioData, SectionConfig } from './types';
const defaults: SectionConfig[] = [
  { key: 'work', label: 'Work', order: 10, enabled: true, showInNav: true },
  { key: 'experience', label: 'Experience', order: 20, enabled: true, showInNav: true },
  { key: 'constellation', label: 'Constellation', order: 30, enabled: true, showInNav: true },
  { key: 'skills', label: 'Skills', order: 40, enabled: true, showInNav: true },
  { key: 'about', label: 'About', order: 50, enabled: true, showInNav: true },
  { key: 'contact', label: 'Contact', order: 70, enabled: true, showInNav: true },
];
export function navigation(data: PortfolioData | null): [string, string][] {
  if (!data) return [];
  const available = (key: string) =>
    key === 'work'
      ? data.projects.length > 0
      : key === 'experience'
        ? data.experience.length > 0
        : key === 'skills'
          ? data.skills.length > 0
          : key === 'constellation'
            ? data.graph.nodes.length > 0
            : key === 'journal'
              ? !!data.articles?.length
              : true;
  return (data.config.sections ?? defaults)
    .filter((s) => s.enabled && s.showInNav && available(s.key))
    .sort((a, b) => a.order - b.order)
    .map((s) => [
      s.label,
      s.key === 'work' &&
      ((data.config.featuredProjectsLimit ?? 4) === 0 || !data.projects.some((p) => p.featured !== false))
        ? '/projects'
        : s.key,
    ]);
}
export function monogram(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase();
}

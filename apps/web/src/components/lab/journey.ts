import type { ExperienceEntry, SkillCategory } from '@/lib/types';

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Studio periods are display text. Ties and undated entries keep their published order.
function dates(period: string) {
  const dates = Array.from(
    period.toLowerCase().matchAll(/(?:([a-z]+)\.?\s+)?\b((?:19|20)\d{2})\b(?:-(0[1-9]|1[0-2])\b)?/g),
    (match) => {
      const month = match[3] ? Number(match[3]) : months.indexOf(match[1]?.slice(0, 3)) + 1;
      return Number(match[2]) * 12 + month;
    },
  );
  return {
    end: /\b(present|current|now|ongoing)\b/i.test(period) ? Infinity : (dates.at(-1) ?? 0),
    start: dates[0] ?? 0,
  };
}

function mentions(text: string, name: string) {
  const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(text);
}

export function journeyRoles(entries: ExperienceEntry[], categories: SkillCategory[]) {
  const skills = new Map(
    categories.flatMap((c) => (c.skillDetails ?? []).map((s) => [s.id, s.name] as const)),
  );
  return entries
    .map((entry) => {
      const linked = (entry.skillIds ?? []).flatMap((id) => skills.get(id) ?? []);
      // Without linked skills, fall back to skills the role's own text names; never to field names.
      const text = [entry.summary, ...entry.achievements, entry.details ?? ''].join(' ').toLowerCase();
      const named = [...skills.values()].filter((name) => mentions(text, name));
      const tech = [...new Set(linked.length ? linked : named)].slice(0, 6);
      return { entry, dates: dates(entry.period), labels: tech.length >= 3 ? tech : [] };
    })
    .sort((a, b) => b.dates.end - a.dates.end || b.dates.start - a.dates.start);
}

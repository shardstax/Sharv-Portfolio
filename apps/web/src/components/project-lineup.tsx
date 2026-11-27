'use client';

import { useEffect, useState } from 'react';

type Entry = { slug: string; featured: boolean };
type Project = { slug: string; title: string; featured?: boolean; sortOrder?: number };
type Draft = { project: Project; published: boolean; deleted: boolean };

/**
 * Settings → Project lineup: the order projects appear in, and which ones show on the homepage.
 * Published projects that are not in the saved lineup yet are appended (off the homepage).
 */
export function ProjectLineup({
  value,
  limit,
  disabled,
  onChange,
}: {
  value: Entry[];
  limit: number;
  disabled: boolean;
  onChange: (next: Entry[]) => void;
}) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/admin/projects?page=0&sort=order', { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((drafts: Draft[]) =>
        setProjects(drafts.filter((d) => d.published && !d.deleted).map((d) => d.project)),
      )
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load projects.');
      });
    return () => controller.abort();
  }, []);

  if (!projects) return <p className="studio-muted">{error || 'Loading projects…'}</p>;

  const known = new Map(projects.map((p) => [p.slug, p]));
  // Saved order first (skipping projects that are no longer published), then any new ones.
  const lineup: Entry[] = [
    ...value.filter((e) => known.has(e.slug)),
    ...projects
      .filter((p) => !value.some((e) => e.slug === p.slug))
      .map((p) => ({ slug: p.slug, featured: value.length ? false : p.featured !== false })),
  ];
  const homepage = lineup
    .filter((e) => e.featured)
    .slice(0, limit)
    .map((e) => e.slug);

  const move = (index: number, by: number) => {
    const next = [...lineup];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    onChange(next);
  };
  const toggle = (index: number) =>
    onChange(lineup.map((e, i) => (i === index ? { ...e, featured: !e.featured } : e)));

  return (
    <div className="studio-lineup">
      <h2 className="studio-subtitle">Project lineup</h2>
      <p className="studio-muted">
        Order of projects on the site. Checked projects appear on the homepage, up to the featured limit (
        {limit}). Every published project is listed on /projects.
      </p>
      {!lineup.length && <p className="studio-muted">Publish a project to add it here.</p>}
      <ol>
        {lineup.map((entry, index) => (
          <li key={entry.slug} className={homepage.includes(entry.slug) ? 'is-home' : ''}>
            <span className="studio-lineup-index">{index + 1}</span>
            <span className="studio-lineup-title">
              {known.get(entry.slug)?.title}
              <small>/{entry.slug}</small>
            </span>
            <span className="studio-lineup-badge">
              {homepage.includes(entry.slug)
                ? 'On homepage'
                : entry.featured
                  ? 'Over the limit'
                  : 'Projects page only'}
            </span>
            <label className="studio-check">
              <input
                type="checkbox"
                checked={entry.featured}
                disabled={disabled}
                onChange={() => toggle(index)}
              />{' '}
              Show on homepage
            </label>
            <span className="studio-lineup-move">
              <button
                type="button"
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
                aria-label={`Move ${known.get(entry.slug)?.title} up`}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={disabled || index === lineup.length - 1}
                onClick={() => move(index, 1)}
                aria-label={`Move ${known.get(entry.slug)?.title} down`}
              >
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

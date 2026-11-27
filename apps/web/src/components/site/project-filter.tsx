'use client';

import { useEffect, useMemo, useState } from 'react';

type Item = { tags: string[]; text: string };

/** Technology chips (most used first) and a search box over the projects list. The choice is kept in the URL so it can be shared. */
export function ProjectFilter({
  items,
  children,
  initialTag = '',
  initialQuery = '',
}: {
  items: Item[];
  children: React.ReactNode[];
  initialTag?: string;
  initialQuery?: string;
}) {
  const [tag, setTag] = useState(initialTag);
  const [query, setQuery] = useState(initialQuery);

  const tags = useMemo(() => {
    const count = new Map<string, { label: string; n: number }>();
    for (const item of items)
      for (const t of new Set(item.tags.map((x) => x.trim()).filter(Boolean))) {
        const key = t.toLowerCase();
        count.set(key, { label: count.get(key)?.label ?? t, n: (count.get(key)?.n ?? 0) + 1 });
      }
    return [...count.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, 8);
  }, [items]);

  useEffect(() => {
    const url = new URL(location.href);
    if (tag) url.searchParams.set('tech', tag);
    else url.searchParams.delete('tech');
    if (query.trim()) url.searchParams.set('q', query.trim());
    else url.searchParams.delete('q');
    history.replaceState(history.state, '', url);
  }, [tag, query]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = items.map(
    (item) =>
      (!tag || item.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) &&
      words.every((w) => item.text.includes(w)),
  );
  const shown = visible.filter(Boolean).length;

  return (
    <>
      <div className="pf-filter" role="search">
        <div className="pf-filter-chips" role="group" aria-label="Filter by technology">
          <button type="button" aria-pressed={!tag} onClick={() => setTag('')}>
            All <span>{items.length}</span>
          </button>
          {tags.map((t) => (
            <button
              type="button"
              key={t.label}
              aria-pressed={tag.toLowerCase() === t.label.toLowerCase()}
              onClick={() => setTag(tag.toLowerCase() === t.label.toLowerCase() ? '' : t.label)}
            >
              {t.label} <span>{t.n}</span>
            </button>
          ))}
        </div>
        <label className="pf-filter-search">
          <span className="pf-sr">Search projects</span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects"
            maxLength={60}
          />
        </label>
      </div>
      <p className="pf-filter-count" aria-live="polite">
        {shown === items.length
          ? `${items.length} project${items.length === 1 ? '' : 's'}`
          : `Showing ${shown} of ${items.length}`}
      </p>
      <div className="pf-showcase is-static">
        <div className="pf-pair pf-pair-grid">{children.filter((_, i) => visible[i])}</div>
      </div>
      {!shown && (
        <div className="pf-filter-empty">
          <p>
            No projects match {tag && <strong>{tag}</strong>}
            {tag && words.length ? ' and ' : ''}
            {words.length ? <strong>&ldquo;{query.trim()}&rdquo;</strong> : ''}.
          </p>
          <button
            type="button"
            className="pf-btn"
            onClick={() => {
              setTag('');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}

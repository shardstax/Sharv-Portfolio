'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { ResolvedBlueprint } from '@/lib/blueprint';
import { BlueprintBadge } from './blueprint-diagram';

export type HeroFlow = { slug: string; title: string; resolved: ResolvedBlueprint };

const CYCLE_MS = 9000;
const TONES = 6;

/** Hero visual: each project's main flow drawn as a trace waterfall, rotating between projects. */
export function HeroTrace({ flows }: { flows: HeroFlow[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (flows.length < 2 || paused) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.quietMotion === 'true'
    )
      return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % flows.length), CYCLE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, flows.length]);

  if (!flows.length) return null;
  const current = flows[index % flows.length];
  const { blueprint } = current.resolved;
  const kinds = new Map(blueprint.nodes.map((node) => [node.id, node]));
  const steps = blueprint.flow.steps.slice(0, 7);
  const total = steps.reduce((sum, s) => sum + s.weight, 0) || 1;
  // Colour each step by the component that runs it, so hand-offs between components are visible.
  const owners = [...new Set(steps.map((s) => s.node))];
  const rows = steps.map((s, i) => {
    const start = (steps.slice(0, i).reduce((sum, prev) => sum + prev.weight, 0) / total) * 100;
    const node = kinds.get(s.node);
    return {
      ...s,
      i,
      start,
      width: Math.max((s.weight / total) * 100, 3),
      tone: owners.indexOf(s.node) % TONES,
      owner: node?.label ?? '',
    };
  });

  return (
    <figure
      ref={root}
      className="pf-trace"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-label={`${current.title}: ${blueprint.flow.name}. Steps: ${steps.map((s) => s.label).join(', ')}.`}
    >
      <div className="pf-trace-head">
        <span className="pf-trace-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="pf-trace-title">flow · {blueprint.flow.name || 'request path'}</span>
        <BlueprintBadge resolved={current.resolved} />
      </div>
      <ol className="pf-trace-rows" key={current.slug} aria-hidden="true">
        {rows.map((row) => (
          <li
            key={row.i}
            style={
              { '--i': row.i, '--start': row.start + '%', '--width': row.width + '%' } as React.CSSProperties
            }
          >
            <span className="pf-trace-name">
              <i data-tone={row.tone} />
              {row.label}
            </span>
            <span className="pf-trace-lane">
              <span className="pf-trace-bar" data-tone={row.tone} />
            </span>
            <span className="pf-trace-owner">{row.owner}</span>
          </li>
        ))}
        <span className="pf-trace-cursor" />
      </ol>
      <figcaption className="pf-trace-foot">
        <span className="pf-trace-tabs" role="tablist" aria-label="Choose a project flow">
          {flows.map((flow, i) => (
            <button
              key={flow.slug}
              type="button"
              role="tab"
              aria-selected={i === index % flows.length}
              onClick={() => setIndex(i)}
            >
              {flow.title}
              {i === index % flows.length && flows.length > 1 && !paused && (
                <i className="pf-trace-timer" aria-hidden="true" />
              )}
            </button>
          ))}
        </span>
        <Link href={'/projects/' + current.slug} className="pf-trace-open">
          Open case study →
        </Link>
      </figcaption>
      <p className="pf-trace-note-line" aria-hidden="true">
        Bar widths are relative effort estimates, not measurements.
      </p>
    </figure>
  );
}

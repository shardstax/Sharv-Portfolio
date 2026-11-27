'use client';

import { useMemo, useState } from 'react';
import type { ResolvedBlueprint } from '@/lib/blueprint';
import { codeLink, KIND_GLYPH, layoutBlueprint } from '@/lib/blueprint';
import { ArrowUpRight } from './icons';

const shortCommit = (commit: string | null) => (commit ? commit.slice(0, 7) : null);

export function BlueprintBadge({ resolved }: { resolved: ResolvedBlueprint }) {
  return resolved.source === 'repository' ? (
    <span className="pf-bp-badge" data-source="repository">
      <i aria-hidden="true" />
      from repo · {shortCommit(resolved.commit)}
    </span>
  ) : (
    <span className="pf-bp-badge" data-source="derived">
      <i aria-hidden="true" />
      from declared stack
    </span>
  );
}

/** Animated architecture diagram. A packet walks the main flow while each component lights up as it is reached. */
export function BlueprintDiagram({
  resolved,
  title,
  interactive = false,
}: {
  resolved: ResolvedBlueprint;
  title: string;
  interactive?: boolean;
}) {
  const { blueprint } = resolved;
  const layout = useMemo(
    () => layoutBlueprint(blueprint, interactive ? 720 : 640, interactive ? 380 : 340),
    [blueprint, interactive],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ?? selected;
  const cycle = Math.max(5, (layout.packet?.hits.length ?? 3) * 1.35);
  const hitAt = new Map(layout.packet?.hits.map((hit) => [hit.id, hit.at]) ?? []);
  const linked = (id: string) =>
    blueprint.edges.some((e) => (e.from === focus && e.to === id) || (e.to === focus && e.from === id));
  const node = blueprint.nodes.find((n) => n.id === selected);
  const maxChars = Math.max(8, Math.floor((layout.nodeW - 36) / 6));
  const fit = (label: string) => (label.length > maxChars ? label.slice(0, maxChars - 1) + '…' : label);
  const summary = `${title} architecture: ${blueprint.nodes.map((n) => n.label).join(', ')}. Main flow: ${blueprint.flow.name}.`;

  return (
    <div
      className={'pf-bp' + (interactive ? ' is-interactive' : '')}
      style={{ '--cycle': cycle + 's' } as React.CSSProperties}
    >
      <div className="pf-viz-head">
        <span>{blueprint.flow.name ? `flow · ${blueprint.flow.name}` : 'architecture'}</span>
        <BlueprintBadge resolved={resolved} />
      </div>
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label={summary}
        className="pf-bp-svg"
      >
        <g className="pf-bp-edges">
          {layout.edges.map((edge) => {
            const on = !!focus && (edge.from === focus || edge.to === focus);
            return (
              <g
                key={edge.from + edge.to}
                className={'pf-bp-edge' + (on ? ' is-on' : '') + (focus && !on ? ' is-dim' : '')}
              >
                <path d={edge.d} className="pf-bp-wire" />
                <path d={edge.d} className="pf-bp-flowline" />
              </g>
            );
          })}
        </g>
        {layout.packet && (
          <g className="pf-bp-packet" aria-hidden="true">
            <circle r="9" className="pf-bp-packet-glow">
              <animateMotion dur={cycle + 's'} repeatCount="indefinite" path={layout.packet.d} />
            </circle>
            <circle r="3.5" className="pf-bp-packet-core">
              <animateMotion dur={cycle + 's'} repeatCount="indefinite" path={layout.packet.d} />
            </circle>
          </g>
        )}
        <g className="pf-bp-nodes">
          {layout.nodes.map((n) => {
            const at = hitAt.get(n.id);
            const props = interactive
              ? {
                  tabIndex: 0,
                  role: 'button',
                  'aria-pressed': selected === n.id,
                  'aria-label': `${n.label} (${n.kind})`,
                  onClick: () => setSelected(selected === n.id ? null : n.id),
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(selected === n.id ? null : n.id);
                    }
                  },
                  onMouseEnter: () => setHover(n.id),
                  onMouseLeave: () => setHover(null),
                }
              : {};
            return (
              <g
                key={n.id}
                {...props}
                transform={`translate(${(n.x - layout.nodeW / 2).toFixed(1)} ${(n.y - layout.nodeH / 2).toFixed(1)})`}
                className={
                  'pf-bp-node' +
                  (at !== undefined ? ' is-hop' : '') +
                  (selected === n.id ? ' is-selected' : '') +
                  (focus && focus !== n.id && !linked(n.id) ? ' is-dim' : '')
                }
                data-kind={n.kind}
                style={at !== undefined ? ({ '--at': at } as React.CSSProperties) : undefined}
              >
                <rect width={layout.nodeW} height={layout.nodeH} rx="9" />
                <text x="14" y={layout.nodeH / 2 + 4} className="pf-bp-glyph">
                  {KIND_GLYPH[n.kind]}
                </text>
                <text x="30" y={layout.nodeH / 2 + 4} className="pf-bp-label">
                  {fit(n.label)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      {interactive && (
        <div className="pf-bp-detail" aria-live="polite">
          {node ? (
            <>
              <p>
                <strong>{node.label}</strong> <span className="pf-bp-kind">{node.kind}</span>
              </p>
              {node.detail && <p className="pf-bp-detail-copy">{node.detail}</p>}
              {codeLink(resolved, node.path) && (
                <a className="pf-link" href={codeLink(resolved, node.path)!} target="_blank" rel="noreferrer">
                  {node.path} <ArrowUpRight size={13} />
                </a>
              )}
            </>
          ) : (
            <p className="pf-bp-hint">
              Select a component to see what it does
              {resolved.source === 'repository' ? ' and open its source' : ''}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

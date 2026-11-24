'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { ConstellationGraph } from '@/lib/types';

export function Constellation({ graph }: { graph: ConstellationGraph }) {
  const [selected, setSelected] = useState('');
  const node = graph.nodes.find((item) => item.id === selected);
  const byId = useMemo(() => new Map(graph.nodes.map((item) => [item.id, item])), [graph.nodes]);
  const connected = node
    ? graph.edges.filter((edge) => edge.includes(node.id)).map(([a, b]) => (a === node.id ? b : a))
    : [];
  const connectionLabels = connected.map((id) => byId.get(id)).filter((item): item is NonNullable<typeof item> => !!item).map((item) => item.label);
  const relationshipSummary = (labels: string[]) => labels.length < 2 ? labels[0] ?? '' : `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`;
  const description = node?.type === 'technology' && connectionLabels.length
    ? `Connected to ${relationshipSummary(connectionLabels)}.`
    : node?.description;
  const neighbors = new Set(connected);
  const counts = {
    project: graph.nodes.filter((item) => item.type === 'project').length,
    technology: graph.nodes.filter((item) => item.type === 'technology').length,
    experience: graph.nodes.filter((item) => item.type === 'experience').length,
  };

  return (
    <div className="constellation constellation-mesh">
      <div className="graph mesh-canvas" aria-label="Interactive engineering relationship mesh">
        <div className="mesh-rings" aria-hidden="true" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {graph.edges.map(([a, b], index) => {
            const from = byId.get(a);
            const to = byId.get(b);
            if (!from || !to) return null;
            const active = node && (a === node.id || b === node.id);
            return <line key={`${a}-${b}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
              className={active ? 'mesh-edge active' : 'mesh-edge'} style={{ animationDelay: `${(index % 9) * 0.12}s` }} />;
          })}
        </svg>
        {graph.nodes.map((item, index) => (
          <button key={item.id} style={{ left: `${item.x}%`, top: `${item.y}%`, '--node-delay': `${index * 0.13}s` } as React.CSSProperties}
            className={`graph-node mesh-node ${item.type} ${item.id === node?.id ? 'selected' : ''} ${neighbors.has(item.id) ? 'connected' : ''}`}
            onClick={() => setSelected(item.id)} aria-pressed={item.id === node?.id}
            aria-label={`${item.type}: ${item.label}`}>
            <span className="node-orb"><i /></span><span className="node-label">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="graph-list" aria-label="Select an item in the engineering mesh">
        {graph.nodes.map((item) => <button key={item.id} onClick={() => setSelected(item.id)} aria-pressed={item.id === node?.id}>{item.label}</button>)}
      </div>

      <aside className="graph-detail mesh-detail" aria-live="polite">
        {node ? <>
          <div className="mesh-detail-main">
            <span className={`eyebrow mesh-type ${node.type}`}>{node.type === 'technology' ? 'Skill' : node.type}</span>
            <h3>{node.label}</h3>{description&&<p>{description}</p>}
            {node.href && <Link className="text-link" href={node.href}>Explore case study ↗</Link>}
          </div>
          <div className="detail-divider">
            <span className="small-label">CONNECTIONS</span>
            <div className="chips">{connected.length ? connected.map((id) => {
              const item = byId.get(id);
              return item ? <button className="chip" key={id} onClick={() => setSelected(id)}>{item.label}</button> : null;
            }) : <span className="mesh-no-links">No related skills published.</span>}</div>
          </div>
        </> : <>
          <div className="mesh-overview-copy"><span className="eyebrow">A map of the work</span><h3>Follow the connections.</h3><p>Select a project, skill, or role to see where they meet. Lines show only relationships recorded in the portfolio.</p></div>
          <div className="mesh-counts"><span><i className="legend-project" />{counts.project} projects</span><span><i />{counts.technology} skills</span><span><i className="legend-experience" />{counts.experience} roles</span></div>
        </>}
      </aside>

      <div className="graph-legend"><span><i className="legend-project" /> Projects</span><span><i /> Skills</span><span><i className="legend-experience" /> Experience</span><span className="legend-hint">Select a node to follow its connections ↗</span></div>
    </div>
  );
}

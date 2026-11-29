import { useEffect, useRef, useState } from 'react';
import { Markdown } from '@/components/markdown';
import type { journeyRoles } from '../journey';

type Roles = ReturnType<typeof journeyRoles>;
const nodes = [
  [44, 44],
  [148, 18],
  [148, 66],
  [270, 18],
  [270, 66],
  [374, 44],
];
const links = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [2, 3],
  [3, 5],
  [4, 5],
];

function ServiceGraph({ labels, live }: { labels: string[]; live: boolean }) {
  return (
    <svg className="lab-service" viewBox="0 0 418 90" role="img" aria-label={labels.join(', ')}>
      {links
        .filter(([, to]) => to < labels.length)
        .map(([from, to], i) => {
          const [x, y] = nodes[from],
            [ex, ey] = nodes[to];
          const mid = (x + ex) / 2;
          const path = `M${x},${y} C${mid},${y} ${mid},${ey} ${ex},${ey}`;
          return (
            <g key={i}>
              <path d={path} />
              {live && (
                <circle r="2" className="lab-packet">
                  <animateMotion
                    path={path}
                    dur={`${1.8 + i * 0.23}s`}
                    begin={`-${i * 0.8}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              )}
            </g>
          );
        })}
      {labels.map((label, i) => (
        <g key={i} transform={`translate(${nodes[i].join(' ')})`}>
          <title>{label}</title>
          <circle className="lab-service-halo" r="5" />
          <circle r="2.2" />
          <text y="15" textAnchor="middle">
            {label.length > 15 ? label.slice(0, 14) + '…' : label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function RoleCard({
  role,
  motion,
  active,
  index,
  total,
}: {
  role: Roles[number];
  motion: boolean;
  active: boolean;
  index: number;
  total: number;
}) {
  const { entry, labels } = role;
  const graph = useRef<HTMLDivElement>(null);
  const [graphVisible, setGraphVisible] = useState(false);
  useEffect(() => {
    if (!motion || !graph.current || typeof IntersectionObserver === 'undefined') return;
    const visible = new IntersectionObserver(([entry]) => setGraphVisible(entry.isIntersecting));
    visible.observe(graph.current);
    return () => visible.disconnect();
  }, [motion]);
  return (
    <div className="lab-role-stop" data-lab-role>
      <article className="lab-panel lab-role-card" data-reveal>
        <div className="lab-role-meta">
          <p className="lab-label">{entry.period}</p>
          <span>
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </div>
        <h3>{entry.organization}</h3>
        <p className="lab-role-title">{entry.title}</p>
        <div className="lab-role-body">
          {entry.summary && <p>{entry.summary}</p>}
          {!!entry.achievements.length && (
            <ul>
              {entry.achievements.map((point, i) => (
                <li key={i}>
                  <Markdown inline>{point}</Markdown>
                </li>
              ))}
            </ul>
          )}
          {entry.details && (
            <details>
              <summary>Role details</summary>
              <Markdown>{entry.details}</Markdown>
            </details>
          )}
        </div>
        {labels.length > 0 && (
          <div ref={graph}>
            <ServiceGraph labels={labels} live={motion && active && graphVisible} />
          </div>
        )}
      </article>
    </div>
  );
}

export function Experience({
  title,
  roles,
  motion,
  activeRole,
}: {
  title: string;
  roles: Roles;
  motion: boolean;
  activeRole: number;
}) {
  return (
    <div className="lab-journey" data-reveal-group>
      <h2 className="lab-section-title" data-reveal="line">
        <span className="lab-reveal-line">{title}</span>
      </h2>
      <div className="lab-role-track">
        {roles.map((role, i) => (
          <RoleCard
            key={i}
            role={role}
            motion={motion}
            active={activeRole === i}
            index={i}
            total={roles.length}
          />
        ))}
        {!roles.length && (
          <p className="lab-empty" data-reveal>
            No published roles yet.
          </p>
        )}
      </div>
    </div>
  );
}

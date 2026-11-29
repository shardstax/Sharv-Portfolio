import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Constellation } from '../constellation';
import type { LabStore } from '../lab-store';
import { SkillMap } from './skill-map';

const pad = (value: number) => String(value).padStart(2, '0');
const usage = (projects: number) =>
  projects ? `${projects} project${projects === 1 ? '' : 's'}` : 'Toolkit';

export function Skills({
  title,
  model,
  store,
  staticMode,
}: {
  title: string;
  model: Constellation;
  store: LabStore;
  staticMode: boolean;
}) {
  const [selected, select] = useState(-1);
  const [hovered, hover] = useState(-1);
  const [engaged, setEngaged] = useState(false);
  const highlighted = hovered >= 0 ? hovered : engaged ? selected : -1;
  const active = model.stars[highlighted];
  const group = model.stars[selected]?.group ?? active?.group ?? 0;
  const cluster = model.clusters[group];
  const legend = useRef<HTMLDivElement>(null);
  const keyboardTarget = useRef(-1);
  useLayoutEffect(() => {
    if (keyboardTarget.current >= 0) {
      legend.current?.querySelector<HTMLButtonElement>(`[data-skill="${keyboardTarget.current}"]`)?.focus();
      keyboardTarget.current = -1;
    }
  }, [selected]);
  function choose(index: number) {
    select(index);
    setEngaged(index >= 0);
    hover(-1);
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = model.stars.length;
    const next: Record<string, number> = {
      ArrowRight: (index + 1) % count,
      ArrowDown: (index + 1) % count,
      ArrowLeft: (index + count - 1) % count,
      ArrowUp: (index + count - 1) % count,
      Home: 0,
      End: count - 1,
    };
    if (!Object.hasOwn(next, e.key)) return;
    e.preventDefault();
    if (next[e.key] === index) return;
    keyboardTarget.current = next[e.key];
    choose(next[e.key]);
  }
  return (
    <div className="lab-skills-stage" data-reveal-group>
      <h2 className="lab-section-title" data-reveal="line">
        <span className="lab-reveal-line">{title}</span>
      </h2>
      {!cluster ? (
        <p className="lab-empty" data-reveal>
          No published skills yet.
        </p>
      ) : (
        <div className="lab-atlas">
          {!staticMode && (
            <SkillMap model={model} selected={highlighted} store={store} onSelect={choose} onHover={hover} />
          )}
          <ul className={staticMode ? 'lab-skill-catalog' : 'lab-sr'} aria-label="Skills by category">
            {model.clusters.map((c, i) => (
              <li key={i}>
                <strong>{c.name}</strong>
                <ul>
                  {c.stars.map((s) => (
                    <li key={s.index}>{s.name}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="lab-legend" ref={legend} data-reveal>
            <p className="lab-label">Categories</p>
            <div className="lab-categories">
              {model.clusters.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={group === i}
                  style={
                    {
                      '--lab-tint': `${c.tint * 100}%`,
                      '--lab-share': `${(100 * c.stars.length) / model.stars.length}%`,
                    } as CSSProperties
                  }
                  onClick={() => choose(c.stars[0].index)}
                  onBlur={() => setEngaged(false)}
                >
                  <span className="lab-category-index" aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <span className="lab-category-name">{c.name}</span>
                  <span className="lab-category-count">
                    {c.stars.length} <span className="lab-sr">skills</span>
                  </span>
                </button>
              ))}
            </div>
            <div
              key={group}
              className="lab-skill-choices"
              role="group"
              aria-label={`${cluster.name} skills. Use arrow keys to browse.`}
            >
              {cluster.stars.map((s, order) => (
                <button
                  key={s.index}
                  type="button"
                  data-skill={s.index}
                  style={{ '--lab-order': order } as CSSProperties}
                  tabIndex={(selected < 0 ? cluster.stars[0].index : selected) === s.index ? 0 : -1}
                  aria-pressed={highlighted === s.index}
                  onFocus={() => choose(s.index)}
                  onBlur={() => setEngaged(false)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') hover(s.index);
                  }}
                  onPointerLeave={() => hover(-1)}
                  onClick={() => choose(s.index)}
                  onKeyDown={(e) => navigate(e, s.index)}
                >
                  <span data-skill-name>{s.name}</span>
                  <small>{usage(s.projects.length)}</small>
                </button>
              ))}
            </div>
            <div className="lab-readout" aria-live="polite" aria-atomic="true">
              {active ? (
                <div key={active.index} className="lab-readout-body">
                  <strong>{active.name}</strong>
                  <span>{active.projects.length ? 'used in' : 'in my toolkit'}</span>
                  {!!active.projects.length && (
                    <ul>
                      {active.projects.map((p, order) => (
                        <li key={p.title} style={{ '--lab-order': order } as CSSProperties}>
                          {p.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <span>
                  {staticMode
                    ? 'Choose a skill to see its projects.'
                    : 'Drag the globe to rotate it. Choose a skill to see where it was used.'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

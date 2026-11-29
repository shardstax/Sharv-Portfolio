import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import type { Constellation, ProjectPoint } from '../constellation';
import { clamp, type LabStore } from '../lab-store';

type Spot = ReturnType<ProjectPoint>;
type Box = { x: number; y: number; w: number; h: number };

export function SkillMap({
  model,
  selected,
  store,
  onSelect,
  onHover,
}: {
  model: Constellation;
  selected: number;
  store: LabStore;
  onSelect: (id: number) => void;
  onHover: (id: number) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const hits = useRef<Spot[]>([]);
  const drag = useRef<{ id: number; x: number; y: number; distance: number; time: number } | null>(null);
  const active = model.stars[selected];
  useLayoutEffect(() => {
    const el = surface.current;
    if (!el) return;
    const view = store.constellation;
    const labels = Array.from(el.querySelectorAll<HTMLElement>('[data-map-label]')).map((node) => ({
      node,
      group: node.dataset.mapLabel === 'group',
      index: Number(node.dataset.index),
      w: node.offsetWidth,
      h: node.offsetHeight,
    }));
    const markers = Array.from(el.querySelectorAll<HTMLElement>('.lab-project-marker'));
    const paths = Array.from(el.querySelectorAll<SVGPathElement>('path'));
    view.bind(el, selected, (project, width, height) => {
      const spots = hits.current;
      for (const star of model.stars) spots[star.index] = project(star.point);
      const occupied: Box[] = [];
      const source = spots[selected];
      markers.forEach((node, i) => {
        const right = i % 2 === 1;
        const x = right ? width - 6 : 6;
        const rows = right ? Math.floor(markers.length / 2) : Math.ceil(markers.length / 2);
        const y = height * (0.13 + (0.74 * (Math.floor(i / 2) + 0.5)) / rows);
        node.style.transform = `translate(${x}px,${y}px) translate(${right ? '-100%' : '0'},-50%)`;
        if (source)
          paths[i].setAttribute(
            'd',
            `M ${source.x} ${source.y} Q ${(source.x + x) / 2} ${Math.min(y, source.y) - height * 0.14} ${x} ${y}`,
          );
        occupied.push({ x: right ? width * 0.75 : 0, y: y - 9, w: width * 0.25, h: 18 });
      });
      for (const label of labels) {
        const { node, index, w, h, group } = label;
        const spot = group ? project(model.clusters[index].center) : spots[index];
        const important = group || index === selected;
        const x = clamp(spot.x + (group ? -w / 2 : 7), 2, Math.max(2, width - w - 2));
        const ideal = spot.y + (group ? -h - 6 : 3);
        let y = clamp(ideal, 0, height - h);
        const collides = () =>
          occupied.some((b) => x < b.x + b.w + 4 && x + w + 4 > b.x && y < b.y + b.h + 2 && y + h + 2 > b.y);
        // Reserve space for category and selected labels before fitting the ambient names.
        if (important && collides()) {
          for (let n = 1; n < (height / (h + 2)) * 2; n++) {
            y = clamp(ideal + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (h + 2), 0, height - h);
            if (!collides()) break;
          }
        }
        const show = important || (spot.z > -0.3 && !collides());
        node.style.visibility = show ? 'visible' : 'hidden';
        if (show) {
          node.style.transform = `translate3d(${x}px,${y}px,0)`;
          occupied.push({ x, y, w, h });
        }
      }
    });
    const resize = new ResizeObserver(() => {
      for (const label of labels) {
        label.w = label.node.offsetWidth;
        label.h = label.node.offsetHeight;
      }
      view.measure();
      store.invalidate?.();
    });
    resize.observe(el);
    for (const label of labels) resize.observe(label.node);
    store.invalidate?.();
    return () => {
      resize.disconnect();
      view.bind(null, -1, null);
    };
  }, [model, selected, store]);
  useLayoutEffect(
    () => () => {
      store.constellation.endDrag(false);
    },
    [store],
  );
  function hitTest(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    let nearest = -1,
      distance = e.pointerType === 'touch' ? 22 : 15;
    hits.current.forEach((p, i) => {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < distance) {
        distance = d;
        nearest = i;
      }
    });
    return nearest;
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    const last = drag.current;
    if (!last) {
      if (e.pointerType === 'mouse') onHover(hitTest(e));
      return;
    }
    if (last.id !== e.pointerId) return;
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y;
    const dt = Math.max(0.012, (e.timeStamp - last.time) / 1000);
    const view = store.constellation;
    view.dragBy(dx, dy, dt);
    drag.current = {
      id: last.id,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      distance: last.distance + Math.hypot(dx, dy),
    };
    store.invalidate?.();
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    const last = drag.current;
    if (last?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && last.distance < 5) onSelect(hitTest(e));
    const view = store.constellation;
    view.endDrag(e.type === 'pointerup' && e.timeStamp - last.time <= 100 && !store.reduced);
    drag.current = null;
    store.invalidate?.();
  }
  return (
    <div
      className="lab-skill-map"
      data-cursor-label="Rotate"
      ref={surface}
      aria-hidden="true"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        onHover(-1);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, distance: 0 };
        store.constellation.beginDrag();
      }}
      onPointerMove={move}
      onPointerLeave={() => onHover(-1)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <svg key={selected} className="lab-project-arcs">
        {active?.projects.map((p) => (
          <path key={p.slug} pathLength="1" />
        ))}
      </svg>
      {active?.projects.map((p) => (
        <span className="lab-project-marker" key={p.slug}>
          {p.title}
        </span>
      ))}
      {model.clusters.map((c, i) => (
        <span key={i} className="lab-cluster-label" data-map-label="group" data-index={i}>
          {c.name}
        </span>
      ))}
      {active && (
        <span className="lab-star-label is-selected" data-map-label="star" data-index={selected}>
          {active.name}
        </span>
      )}
      {model.stars
        .filter((s) => s.primary && s.index !== selected)
        .map((s) => (
          <span key={s.index} className="lab-star-label" data-map-label="star" data-index={s.index}>
            {s.name}
          </span>
        ))}
    </div>
  );
}

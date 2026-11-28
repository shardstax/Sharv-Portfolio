'use client';

import { useEffect, useRef, useState } from 'react';
import { ringOffset, ringPose, wrap, type LabWork } from '../work';
import { WorkCard } from './work-card';
import { WorkPanel } from './work-panel';

const pad = (n: number) => String(n).padStart(2, '0');
const IDLE_STEP_MS = 5500;

/**
 * Selected work as a ring of glass cards. The ring eases toward a target card; each card trails
 * the ring a little, so a turn ripples through the set. Phones get a swipe list instead.
 */
export function Work({ title, works, reduced }: { title: string; works: LabWork[]; reduced: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const step = useRef<(by: number) => void>(() => {});
  const [front, setFront] = useState(0);
  const [ring, setRing] = useState(true);
  const [open, setOpen] = useState<{ index: number; from: DOMRect | null } | null>(null);
  const opened = useRef(false);
  const count = works.length;

  useEffect(() => {
    opened.current = !!open;
  }, [open]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !count) return;
    const cards = () => Array.from(el.querySelectorAll<HTMLElement>('[data-lab-card]'));
    const narrow = matchMedia('(max-width: 720px)');
    let position = 0;
    let target = 0;
    let shown = works.map(() => 0);
    let frame = 0;
    let last = 0;
    let touched = performance.now();
    let visible = false;
    // The idle turn pauses while someone points at or focuses the ring (WCAG 2.2.2).
    let attended = false;
    let drag: { x: number; at: number; moved: number; speed: number } | null = null;
    let wheel = 0;

    const paint = () => {
      const radius = Math.min(el.clientWidth * 0.34, 500);
      cards().forEach((card, i) => {
        const pose = ringPose(ringOffset(i, shown[i], count), count);
        card.style.transform =
          `translate(-50%, -50%) translate3d(${(Math.sin(pose.angle) * radius).toFixed(1)}px, 0, ` +
          `${((pose.depth - 1) * radius).toFixed(1)}px) rotateY(${(pose.angle * 0.55).toFixed(3)}rad) ` +
          `scale(${pose.scale.toFixed(3)})`;
        card.style.opacity = pose.opacity.toFixed(3);
        card.style.filter = pose.blur
          ? `blur(${pose.blur.toFixed(2)}px) brightness(${0.5 + 0.5 * pose.opacity})`
          : '';
        card.style.zIndex = String(Math.round(pose.depth * 100) + 100);
      });
    };
    const clear = () => cards().forEach((card) => card.removeAttribute('style'));

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.2, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      if (!drag) position += (target - position) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
      let moving = !!drag || Math.abs(target - position) > 0.0005;
      shown = shown.map((s, i) => {
        if (reduced) return position;
        const lag = 11 - 2.4 * Math.min(2, Math.abs(ringOffset(i, position, count)));
        const next = s + (position - s) * (1 - Math.exp(-dt * lag));
        if (Math.abs(next - position) > 0.0005) moving = true;
        return next;
      });
      paint();
      setFront(wrap(Math.round(position), count));
      if (moving) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const schedule = () => {
      if (!frame && !narrow.matches) frame = requestAnimationFrame(tick);
    };
    const go = (by: number) => {
      touched = performance.now();
      if (narrow.matches) {
        const width = cards()[0]?.offsetWidth ?? el.clientWidth;
        el.scrollBy({ left: by * width, behavior: reduced ? 'instant' : 'smooth' });
        return;
      }
      target = Math.round(target) + by;
      schedule();
    };
    step.current = go;

    const layout = () => {
      setRing(!narrow.matches);
      cancelAnimationFrame(frame);
      frame = 0;
      if (narrow.matches) clear();
      else schedule();
    };

    const down = (e: PointerEvent) => {
      if (narrow.matches || e.button !== 0) return;
      drag = { x: e.clientX, at: e.timeStamp, moved: 0, speed: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.moved += Math.abs(dx);
      if (drag.moved > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      const width = cards()[0]?.offsetWidth || 400;
      const seconds = Math.max(0.008, (e.timeStamp - drag.at) / 1000);
      position -= dx / width;
      target = position;
      drag.speed = -dx / width / seconds;
      drag.x = e.clientX;
      drag.at = e.timeStamp;
      schedule();
    };
    const up = () => {
      if (!drag) return;
      const fling = Math.max(-2, Math.min(2, drag.speed * 0.2));
      el.dataset.dragged = drag.moved > 6 ? 'true' : '';
      drag = null;
      touched = performance.now();
      target = Math.round(position + fling);
      schedule();
    };
    const wheeled = (e: WheelEvent) => {
      if (narrow.matches || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      wheel += e.deltaX;
      if (Math.abs(wheel) > 60) {
        go(Math.sign(wheel));
        wheel = 0;
      }
    };
    const scrolled = () => {
      if (!narrow.matches) return;
      const width = cards()[0]?.offsetWidth || el.clientWidth;
      setFront(wrap(Math.round(el.scrollLeft / width), count));
    };
    const seen = new IntersectionObserver(([entry]) => {
      // The idle turn waits for people to see the front card first.
      if (entry.isIntersecting && !visible) touched = performance.now();
      visible = entry.isIntersecting;
    });
    const drift = window.setInterval(() => {
      if (
        !reduced &&
        visible &&
        !attended &&
        !drag &&
        !opened.current &&
        performance.now() - touched > IDLE_STEP_MS
      )
        go(1);
    }, 1000);

    const attend = () => {
      attended = el.matches(':hover') || el.contains(document.activeElement);
      touched = performance.now();
    };

    layout();
    seen.observe(el);
    el.addEventListener('pointerenter', attend);
    el.addEventListener('pointerleave', attend);
    el.addEventListener('focusin', attend);
    el.addEventListener('focusout', attend);
    narrow.addEventListener('change', layout);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheeled, { passive: false });
    el.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(drift);
      seen.disconnect();
      narrow.removeEventListener('change', layout);
      el.removeEventListener('pointerenter', attend);
      el.removeEventListener('pointerleave', attend);
      el.removeEventListener('focusin', attend);
      el.removeEventListener('focusout', attend);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheeled);
      el.removeEventListener('scroll', scrolled);
    };
  }, [count, works, reduced]);

  if (!count)
    return (
      <div className="lab-work">
        <h2 className="lab-section-title">{title}</h2>
        <p className="lab-empty">No published projects yet.</p>
      </div>
    );

  const openCard = (index: number, card: HTMLElement) => {
    if (ring && index !== front) {
      step.current(ringOffset(index, front, count));
      return;
    }
    setOpen({ index, from: card.getBoundingClientRect() });
  };

  return (
    <div className="lab-work">
      <header className="lab-work-head">
        <h2 className="lab-section-title">{title}</h2>
        <p className="lab-work-count" aria-live="polite" aria-atomic="true">
          <span>{pad(front + 1)}</span> / {pad(count)}
        </p>
      </header>
      <div
        ref={stage}
        className="lab-ring"
        role="region"
        aria-roledescription="carousel"
        aria-label={`${title}. Use the arrow keys to turn.`}
        tabIndex={0}
        data-ring={ring}
        data-open={!!open || undefined}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          step.current(e.key === 'ArrowRight' ? 1 : -1);
          if (e.target !== e.currentTarget) e.currentTarget.focus();
        }}
        onClick={(e) => {
          const stageEl = e.currentTarget;
          if (stageEl.dataset.dragged) {
            stageEl.dataset.dragged = '';
            return;
          }
          const card = (e.target as HTMLElement).closest<HTMLElement>('[data-lab-card]');
          if (!card || (e.target as HTMLElement).closest('a, button')) return;
          openCard(Number(card.dataset.labCard), card);
        }}
      >
        <div className="lab-ring-track">
          {works.map((work, i) => (
            <WorkCard
              key={work.slug}
              work={work}
              index={i}
              count={count}
              front={i === front}
              ring={ring}
              onOpen={openCard}
            />
          ))}
        </div>
      </div>
      <div className="lab-ring-controls">
        <button type="button" aria-label="Previous project" onClick={() => step.current(-1)}>
          <span aria-hidden="true">←</span>
        </button>
        <button type="button" aria-label="Next project" onClick={() => step.current(1)}>
          <span aria-hidden="true">→</span>
        </button>
      </div>
      {open && (
        <WorkPanel
          work={works[open.index]}
          from={open.from}
          reduced={reduced}
          onClose={() => {
            const index = open.index;
            setOpen(null);
            requestAnimationFrame(() =>
              stage.current
                ?.querySelector<HTMLElement>(`[data-lab-card="${index}"] h3 button`)
                ?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
    </div>
  );
}

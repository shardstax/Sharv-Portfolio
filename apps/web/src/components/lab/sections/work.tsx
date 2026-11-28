'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  boundPosition,
  elasticPosition,
  projectScroll,
  releasePosition,
  scrollPosition,
  type LabWork,
} from '../work';
import { animateWorkCards, WorkCard } from './work-card';
import { WorkPanel } from './work-panel';

const pad = (value: number) => String(value).padStart(2, '0');
const desktop = '(min-width: 721px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)';
function watchDesktop(notify: () => void) {
  const query = matchMedia(desktop);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}
const isDesktop = () => matchMedia(desktop).matches;
const serverDesktop = () => false;

type Navigate = (value: number, relative?: boolean) => void;

function bindList(
  ring: HTMLElement,
  cards: HTMLElement[],
  initial: number,
  reduced: boolean,
  select: (i: number) => void,
) {
  let stride = 1;
  let destination: number | null = null;
  const scrolled = () => {
    const position = ring.scrollLeft / stride;
    select(boundPosition(Math.round(position), cards.length));
    if (destination !== null && Math.abs(destination - position) < 0.01) destination = null;
  };
  const measure = () => {
    stride = cards.length > 1 ? Math.max(1, cards[1].offsetLeft - cards[0].offsetLeft) : 1;
    scrolled();
  };
  const navigate: Navigate = (value, relative) => {
    const current = destination ?? Math.round(ring.scrollLeft / stride);
    destination = boundPosition(relative ? current + value : value, cards.length);
    ring.scrollTo({ left: destination * stride, behavior: reduced ? 'instant' : 'smooth' });
  };
  const interrupt = () => {
    destination = null;
  };
  measure();
  ring.scrollTo({ left: initial * stride, behavior: 'instant' });
  scrolled();
  const resize = new ResizeObserver(measure);
  resize.observe(ring);
  resize.observe(cards[0]);
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  ring.addEventListener('scroll', scrolled, options);
  ring.addEventListener('pointerdown', interrupt, options);
  ring.addEventListener('wheel', interrupt, options);
  return {
    navigate,
    dispose() {
      resize.disconnect();
      events.abort();
    },
  };
}

function bindStage(root: HTMLElement, ring: HTMLElement, cards: HTMLElement[], select: (i: number) => void) {
  const count = cards.length;
  const titles = Array.from(root.querySelectorAll<HTMLElement>('.lab-work-titles span'));
  const deck = animateWorkCards(cards, titles, select);
  const hint = ring.querySelector<HTMLElement>('.lab-work-hint');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let viewport = 1;
  let width = 1;
  let cardWidth = 1;
  let target = 0;
  let drag: {
    id: number;
    start: number;
    origin: number;
    raw: number;
    time: number;
    speed: number;
    moved: boolean;
  } | null = null;
  let suppressClick = false;
  let wheelTimer = 0;
  let wheelStart = 0;
  let lastWheel = -Infinity;

  const readScroll = () => {
    if (drag?.moved || scrollFrame) return;
    const position = scrollPosition(-root.getBoundingClientRect().top, viewport, count);
    if (position !== target) {
      target = position;
      deck.move(position);
    }
  };
  const measure = () => {
    viewport = root.offsetHeight / (count + 1);
    width = ring.clientWidth;
    cardWidth = Math.max(1, cards[0].offsetWidth);
    readScroll();
    deck.layout(width, cardWidth, target);
  };
  // An already-running Lenis turn can overwrite a native scroll on its next frame.
  // Keep the selected anchor until that turn ends or the visitor gives fresh input.
  let scrollFrame = 0;
  let anchor = 0;
  const stopSync = () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  };
  const sync = () => {
    window.scrollTo({ top: anchor, behavior: 'instant' });
    scrollFrame = document.documentElement.classList.contains('lenis-smooth')
      ? requestAnimationFrame(sync)
      : 0;
  };
  const seek = (position: number) => {
    target = position;
    deck.move(position);
    anchor = window.scrollY + root.getBoundingClientRect().top + projectScroll(position, viewport, count);
    stopSync();
    sync();
  };
  const navigate: Navigate = (value, relative) => {
    clearTimeout(wheelTimer);
    seek(boundPosition(relative ? Math.round(target) + value : value, count));
  };
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    clearTimeout(wheelTimer);
    suppressClick = false;
    drag = {
      id: e.pointerId,
      start: e.clientX,
      origin: target,
      raw: target,
      time: e.timeStamp,
      speed: 0,
      moved: false,
    };
  };
  const move = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.start;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) ring.setPointerCapture(e.pointerId);
      drag.moved = true;
      const raw = drag.origin - dx / cardWidth;
      drag.speed = ((raw - drag.raw) * 1000) / Math.max(8, e.timeStamp - drag.time);
      drag.raw = raw;
      drag.time = e.timeStamp;
      seek(elasticPosition(raw, count));
    }
    if (!fine.matches || e.pointerType === 'touch') return;
    const rect = ring.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    deck.tilt((x / width - 0.5) * 6, (0.5 - y / rect.height) * 5);
    if (hint) {
      hint.style.transform = `translate3d(${x + 16}px, ${y + 14}px, 0)`;
      hint.hidden = !!(e.target instanceof Element && e.target.closest('a,button'));
    }
  };
  const leave = () => {
    deck.tilt(0, 0);
    if (hint) hint.hidden = true;
  };
  const up = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const { moved, speed, raw, time } = drag;
    drag = null;
    if (!moved) return;
    suppressClick = true;
    const momentum = e.type === 'pointerup' ? speed * Math.exp(-(e.timeStamp - time) / 90) : 0;
    navigate(releasePosition(raw, momentum, count));
  };
  const click = (e: MouseEvent) => {
    if (suppressClick && e.detail > 0) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppressClick = false;
  };
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || drag || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
      clearTimeout(wheelTimer);
      return;
    }
    e.preventDefault();
    if (e.timeStamp - lastWheel > 160) wheelStart = target;
    lastWheel = e.timeStamp;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    seek(boundPosition(target + (e.deltaX * unit) / cardWidth, count));
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => {
      const delta = target - wheelStart;
      const index = Math.round(target);
      // A single wheel notch should turn a card even on a wide display.
      const nudge = index === Math.round(wheelStart) && Math.abs(delta) * cardWidth >= 60;
      navigate(nudge ? index + Math.sign(delta) : index);
    }, 160);
  };

  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(root);
  resize.observe(ring);
  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener('scroll', readScroll, { ...options, passive: true });
  const interrupt = () => {
    stopSync();
    clearTimeout(wheelTimer);
  };
  for (const input of ['pointerdown', 'wheel', 'keydown', 'touchstart']) {
    window.addEventListener(input, interrupt, { ...options, capture: true, passive: true });
  }
  ring.addEventListener('pointerdown', down, options);
  ring.addEventListener('pointermove', move, options);
  ring.addEventListener('pointerleave', leave, options);
  window.addEventListener('pointerup', up, options);
  window.addEventListener('pointercancel', up, options);
  ring.addEventListener('click', click, { ...options, capture: true });
  ring.addEventListener('wheel', wheel, { ...options, passive: false });
  return {
    navigate,
    dispose() {
      events.abort();
      resize.disconnect();
      interrupt();
      deck.dispose();
      if (hint) hint.hidden = true;
    },
  };
}

export function Work({ title, works, reduced }: { title: string; works: LabWork[]; reduced: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const navigate = useRef<Navigate>(() => {});
  const active = useRef(0);
  const rail = useRef<HTMLOListElement>(null);
  const [front, setFront] = useState(0);
  const [open, setOpen] = useState<{ work: LabWork; from: DOMRect; trigger: HTMLElement | null } | null>(
    null,
  );
  const count = works.length;
  const desktopLayout = useSyncExternalStore(watchDesktop, isDesktop, serverDesktop);
  const pinned = desktopLayout && !reduced && count > 1;

  useEffect(() => {
    const el = ring.current;
    if (!el || !root.current || !count) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-lab-card]'));
    const select = (index: number) => {
      if (active.current === index) return;
      if (cards[active.current]?.contains(document.activeElement)) el.focus({ preventScroll: true });
      const track = rail.current;
      const mark = track?.children[index];
      if (track && mark instanceof HTMLElement && track.scrollWidth > track.clientWidth) {
        track.scrollLeft = mark.offsetLeft + (mark.offsetWidth - track.clientWidth) / 2;
      }
      active.current = index;
      setFront(index);
    };
    const controls = pinned
      ? bindStage(root.current, el, cards, select)
      : bindList(el, cards, active.current, reduced, select);
    navigate.current = controls.navigate;
    return controls.dispose;
  }, [count, works, pinned, reduced]);

  const openCard = (index: number, card: HTMLElement) => {
    if (index !== front) {
      navigate.current(index);
      return;
    }
    setOpen({
      work: works[index],
      from: card.getBoundingClientRect(),
      trigger: card.querySelector('h3 button'),
    });
  };

  if (!count)
    return (
      <div className="lab-work lab-work-empty">
        <h2 className="lab-section-title">{title}</h2>
        <p className="lab-empty">No published projects yet.</p>
      </div>
    );

  return (
    <div
      className="lab-work"
      ref={root}
      data-pinned={pinned || undefined}
      data-calm={reduced || undefined}
      style={{ '--work-height': `${(count + 1) * 100}svh` } as CSSProperties}
    >
      <div className="lab-work-stage">
        <header className="lab-work-head">
          <h2 className="lab-section-title">{title}</h2>
          <p className="lab-work-count" aria-live="polite" aria-atomic="true">
            <span>{pad(front + 1)}</span> / {pad(count)}
          </p>
        </header>
        <div className="lab-work-titles" aria-hidden="true">
          {works.map((work) => (
            <span key={work.slug}>{work.title}</span>
          ))}
        </div>
        <div
          ref={ring}
          className="lab-ring"
          role="region"
          aria-roledescription="carousel"
          aria-label={title}
          tabIndex={0}
          data-lenis-prevent-horizontal=""
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            e.currentTarget.focus({ preventScroll: true });
            navigate.current(e.key === 'ArrowRight' ? 1 : -1, true);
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
                onOpen={openCard}
              />
            ))}
          </div>
          <span className="lab-work-hint" aria-hidden="true" hidden>
            Drag
          </span>
        </div>
        <div className="lab-work-foot">
          <ol ref={rail} className="lab-work-rail" aria-label="Project index">
            {works.map((work, i) => (
              <li key={work.slug}>
                <button
                  type="button"
                  aria-label={`Show ${work.title}`}
                  aria-current={i === front ? 'true' : undefined}
                  onClick={() => navigate.current(i)}
                >
                  {pad(i + 1)}
                </button>
              </li>
            ))}
          </ol>
          <div className="lab-ring-controls">
            <button
              type="button"
              aria-label="Previous project"
              aria-disabled={front === 0}
              onClick={() => front > 0 && navigate.current(-1, true)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next project"
              aria-disabled={front === count - 1}
              onClick={() => front < count - 1 && navigate.current(1, true)}
            >
              →
            </button>
          </div>
        </div>
      </div>
      {open && (
        <WorkPanel
          work={open.work}
          from={open.from}
          reduced={reduced}
          onClose={() => {
            setOpen(null);
            (open.trigger?.closest('[data-front]') ? open.trigger : ring.current)?.focus({
              preventScroll: true,
            });
          }}
        />
      )}
    </div>
  );
}

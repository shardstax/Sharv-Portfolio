'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { LabStore } from '../lab-store';
import {
  glide,
  nearestTurn,
  orbitAngle,
  orbitSize,
  releasePosition,
  seeded,
  wrap,
  type LabWork,
} from '../work';
import { paintOrbit, WorkCard } from './work-card';
import { WorkPanel } from './work-panel';
import { LabGitHubPulse } from './github-pulse';
import { labMoment } from '../lab-analytics';

const pad = (value: number) => String(value).padStart(2, '0');
/** A soft light behind the carousel, tinted for the project in front. */
const glow = (work: LabWork) =>
  ({ '--glow-mix': `${Math.round(seeded(work.slug)() * 100)}%` }) as CSSProperties;
const phoneQuery = '(max-width: 720px)';
const isPhone = () => matchMedia(phoneQuery).matches;
const serverPhone = () => false;
function watchPhone(notify: () => void) {
  const media = matchMedia(phoneQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

function bindCarousel(
  root: HTMLElement,
  ring: HTMLElement,
  count: number,
  phone: boolean,
  reduced: boolean,
  store: LabStore,
  select: (slot: number) => void,
) {
  const cards = Array.from(ring.querySelectorAll<HTMLElement>('[data-lab-card]'));
  const titles = Array.from(root.querySelectorAll<HTMLElement>('.lab-work-titles span'));
  const rail = root.querySelector<HTMLElement>('.lab-work-rail');
  const orbit = orbitSize(count);
  const lead = phone && count > 1 ? 1 : 0;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const events = new AbortController();
  const options = { signal: events.signal };
  let position = Math.round(store.workSpin / orbitAngle(1, orbit));
  let drawn = NaN;
  let active = -1;
  let width = 0;
  let cardWidth = 0;
  let stride = 1;
  let writtenLeft = NaN;
  let nativeScroll = false;
  let scrollTimer = 0;
  let elapsed = 0;
  let frame = 0;
  let previous = 0;
  let visible = false;
  let hovered = fine.matches && !!ring.querySelector('[data-lab-card]:hover');
  let focused = root.contains(document.activeElement);
  let panel = false;
  let pressed = false;
  let auto = false;
  let suppressClick = false;
  let drag: { id: number; x: number; origin: number; time: number; speed: number; moved: boolean } | null =
    null;
  let turn: { from: number; to: number; time: number; duration: number; automatic: boolean } | null = null;

  function paint() {
    if (position === drawn) return;
    drawn = position;
    let slot = wrap(Math.round(position), orbit);
    if (phone) {
      if (!nativeScroll) {
        const left = (lead + wrap(position, count)) * stride;
        ring.scrollLeft = left;
        writtenLeft = ring.scrollLeft;
      }
      slot = Math.min(cards.length - 1, Math.max(0, Math.round(ring.scrollLeft / stride)));
    } else {
      paintOrbit(cards, position, width, cardWidth);
    }
    store.spinWork(orbitAngle(position, orbit));
    titles.forEach((title, index) => {
      const offset = nearestTurn(index, position, count) - position;
      const hidden = Math.min(1, Math.abs(offset)) * 100;
      title.style.clipPath = `inset(0 ${offset < 0 ? hidden : 0}% 0 ${offset >= 0 ? hidden : 0}%)`;
    });
    if (slot !== active) {
      if (cards[active]?.contains(document.activeElement)) ring.focus({ preventScroll: true });
      active = slot;
      select(slot);
      const mark = rail?.children[wrap(slot - lead, count)];
      if (rail && mark instanceof HTMLElement && rail.scrollWidth > rail.clientWidth)
        rail.scrollLeft = mark.offsetLeft + (mark.offsetWidth - rail.clientWidth) / 2;
    }
  }

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function sync() {
    auto =
      count > 1 &&
      !reduced &&
      visible &&
      !document.hidden &&
      !hovered &&
      !focused &&
      !pressed &&
      !panel &&
      !nativeScroll;
    ring.dataset.autoplay = auto ? 'on' : 'off';
    previous = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    schedule();
  }
  function move(to: number, automatic = false) {
    nativeScroll = false;
    clearTimeout(scrollTimer);
    elapsed = 0;
    turn = { from: position, to, time: 0, duration: reduced ? 0 : automatic ? 1200 : 640, automatic };
    if (phone) ring.dataset.turning = '';
    schedule();
  }
  function tick(now: number) {
    frame = 0;
    const dt = previous ? Math.min(80, now - previous) : 0;
    previous = now;
    if (turn && !panel && (!turn.automatic || auto)) {
      turn.time += dt;
      const t = turn.duration ? Math.min(1, turn.time / turn.duration) : 1;
      position = turn.from + (turn.to - turn.from) * glide(t);
      if (t === 1) turn = null;
    } else if (!turn && auto) {
      elapsed += dt;
      if (elapsed >= 3600) move(Math.round(position) + 1, true);
    }
    paint();
    if (!turn && !drag?.moved) delete ring.dataset.turning;
    rail?.style.setProperty('--work-time', String(1 - elapsed / 3600));
    if (auto || (turn && !turn.automatic && !panel)) schedule();
  }

  function measure() {
    width = ring.clientWidth;
    cardWidth = cards[0].offsetWidth;
    if (phone)
      stride = cards[1]
        ? cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left
        : cardWidth;
    drawn = NaN;
    schedule();
  }
  const resize = new ResizeObserver(measure);
  resize.observe(ring);
  resize.observe(cards[0]);
  measure();
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(ring);

  function finishScroll() {
    if (pressed || !nativeScroll) return;
    nativeScroll = false;
    drawn = NaN;
    move(Math.round(position));
    sync();
  }
  function scrolled() {
    if (!phone || Math.abs(ring.scrollLeft - writtenLeft) <= 1) return;
    turn = null;
    nativeScroll = true;
    writtenLeft = ring.scrollLeft;
    position = nearestTurn(writtenLeft / stride - lead, position, count);
    elapsed = 0;
    clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(finishScroll, 140);
    sync();
  }
  ring.addEventListener('scroll', scrolled, { ...options, passive: true });
  ring.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick = false;
      pressed = true;
      drag = { id: e.pointerId, x: e.clientX, origin: position, time: e.timeStamp, speed: 0, moved: false };
      sync();
    },
    options,
  );
  ring.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id === e.pointerId && (!phone || e.pointerType === 'mouse') && count > 1) {
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < 5) return;
        if (!drag.moved) ring.setPointerCapture(e.pointerId);
        drag.moved = true;
        if (phone) ring.dataset.turning = '';
        turn = null;
        const next = drag.origin - dx / (phone ? stride : cardWidth * 0.68);
        drag.speed = (1000 * (next - position)) / Math.max(8, e.timeStamp - drag.time);
        drag.time = e.timeStamp;
        position = next;
        elapsed = 0;
        schedule();
      } else if (!phone && !reduced && fine.matches && e.pointerType !== 'touch') {
        const bounds = cards[active]?.getBoundingClientRect();
        if (!bounds) return;
        const x = Math.max(-0.5, Math.min(0.5, (e.clientX - bounds.left) / bounds.width - 0.5));
        const y = Math.max(-0.5, Math.min(0.5, (e.clientY - bounds.top) / bounds.height - 0.5));
        ring.style.setProperty('--tilt-y', `${x * 18}deg`);
        ring.style.setProperty('--tilt-x', `${-y * 13}deg`);
        ring.style.setProperty('--sheen-x', `${50 + x * 100}%`);
        ring.style.setProperty('--sheen-y', `${50 + y * 100}%`);
        ring.style.setProperty('--px', x.toFixed(3));
        ring.style.setProperty('--py', y.toFixed(3));
      }
    },
    options,
  );
  function release(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    pressed = false;
    if (drag.moved) {
      suppressClick = true;
      const speed =
        e.type === 'pointerup' && !reduced ? drag.speed * Math.exp(-(e.timeStamp - drag.time) / 90) : 0;
      move(releasePosition(position, speed));
    }
    drag = null;
    if (nativeScroll) {
      clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(finishScroll, 140);
    }
    sync();
  }
  window.addEventListener('pointerup', release, options);
  window.addEventListener('pointercancel', release, options);
  ring.addEventListener(
    'click',
    (e) => {
      if (suppressClick && e.detail > 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      suppressClick = false;
    },
    { ...options, capture: true },
  );
  // Only resting on a card pauses the orbit; the stage spans the full width, so the empty space
  // around the cards must not stop it.
  ring.addEventListener(
    'pointerover',
    (e) => {
      const onCard = e.target instanceof Element && !!e.target.closest('[data-lab-card]');
      const next = onCard && fine.matches && e.pointerType !== 'touch';
      if (next === hovered) return;
      hovered = next;
      sync();
    },
    options,
  );
  ring.addEventListener(
    'pointerleave',
    () => {
      hovered = false;
      ring.style.removeProperty('--tilt-x');
      ring.style.removeProperty('--tilt-y');
      for (const property of ['--sheen-x', '--sheen-y', '--px', '--py']) ring.style.removeProperty(property);
      sync();
    },
    options,
  );
  root.addEventListener(
    'focusin',
    () => {
      focused = true;
      sync();
    },
    options,
  );
  root.addEventListener(
    'focusout',
    (e) => {
      focused = e.relatedTarget instanceof Node && root.contains(e.relatedTarget);
      sync();
    },
    options,
  );
  document.addEventListener('visibilitychange', sync, options);
  return {
    step: (delta: number) => move(Math.round(turn && !turn.automatic ? turn.to : position) + delta),
    project: (index: number) => move(nearestTurn(index, position, count)),
    slot: (index: number) => move(nearestTurn(index - lead, position, phone ? count : orbit)),
    panel(value: boolean) {
      panel = value;
      sync();
    },
    dispose() {
      events.abort();
      resize.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(scrollTimer);
      delete ring.dataset.turning;
      cards.forEach((card) => {
        card.style.removeProperty('transform');
        card.style.removeProperty('--dim');
        card.style.removeProperty('opacity');
        card.style.removeProperty('visibility');
        card.style.removeProperty('z-index');
      });
    },
  };
}

export function Work({
  title,
  works,
  reduced,
  store,
}: {
  title: string;
  works: LabWork[];
  reduced: boolean;
  store: LabStore;
}) {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const controls = useRef<ReturnType<typeof bindCarousel> | null>(null);
  const [frontSlot, setFrontSlot] = useState(0);
  const [open, setOpen] = useState<{ work: LabWork; from: DOMRect; trigger: HTMLElement | null } | null>(
    null,
  );
  const phone = useSyncExternalStore(watchPhone, isPhone, serverPhone);
  const count = works.length;
  const lead = phone && count > 1 ? 1 : 0;
  const slots = phone ? count + lead * 2 : orbitSize(count);
  const front = count ? wrap(frontSlot - lead, count) : 0;

  useEffect(() => {
    if (!root.current || !ring.current || !count) return;
    const deck = bindCarousel(root.current, ring.current, count, phone, reduced, store, setFrontSlot);
    controls.current = deck;
    return () => {
      deck.dispose();
      controls.current = null;
    };
  }, [count, phone, reduced, store]);

  useEffect(() => {
    controls.current?.panel(!!open);
  }, [open, phone, reduced, store, count]);

  function openCard(slot: number, card: HTMLElement) {
    if (slot !== frontSlot) return controls.current?.slot(slot);
    labMoment('open', works[front].slug);
    setOpen({
      work: works[front],
      from: card.getBoundingClientRect(),
      trigger: card.querySelector('h3 button'),
    });
  }

  if (!count)
    return (
      <div className="lab-work lab-work-empty" data-calm={reduced || undefined}>
        <h2 className="lab-section-title">{title}</h2>
        <LabGitHubPulse />
        <p className="lab-empty">No published projects yet.</p>
      </div>
    );
  return (
    <div className="lab-work" ref={root} data-calm={reduced || undefined}>
      <div className="lab-work-stage">
        <header className="lab-work-head">
          <div className="lab-work-title">
            <h2 className="lab-section-title">{title}</h2>
            <LabGitHubPulse />
          </div>
          <p className="lab-work-count">
            <span>{pad(front + 1)}</span> / {pad(count)}
          </p>
        </header>
        <div
          ref={ring}
          className="lab-ring"
          role="region"
          aria-roledescription="carousel"
          aria-label={title}
          data-autoplay="off"
          data-cursor-label="Drag"
          tabIndex={0}
          data-lenis-prevent-horizontal=""
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            e.currentTarget.focus({ preventScroll: true });
            controls.current?.step(e.key === 'ArrowRight' ? 1 : -1);
          }}
        >
          <div className="lab-work-glow" aria-hidden="true" style={glow(works[front])} />
          <div className="lab-ring-track">
            {Array.from({ length: slots }, (_, slot) => {
              const index = wrap(slot - lead, count);
              const canonical = phone
                ? index === front
                  ? frontSlot
                  : index + lead
                : wrap(nearestTurn(index, frontSlot, count), slots);
              return (
                <WorkCard
                  key={slot}
                  work={works[index]}
                  index={index}
                  count={count}
                  copy={slot !== canonical}
                  front={slot === frontSlot}
                  onOpen={(card) => openCard(slot, card)}
                />
              );
            })}
          </div>
        </div>
        <div className="lab-work-titles" aria-hidden="true">
          {works.map((work) => (
            <span key={work.slug}>{work.title}</span>
          ))}
        </div>
        <div className="lab-work-foot">
          <ol className="lab-work-rail" aria-label="Project index">
            {works.map((work, i) => (
              <li key={work.slug}>
                <button
                  type="button"
                  aria-label={`Show ${work.title}`}
                  aria-current={i === front ? 'true' : undefined}
                  onClick={() => controls.current?.project(i)}
                >
                  {i === front && (
                    <svg className="lab-work-clock" viewBox="0 0 36 36" aria-hidden="true">
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        pathLength="1"
                        strokeDasharray="1"
                        strokeDashoffset="1"
                      />
                    </svg>
                  )}
                  <span>{pad(i + 1)}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="lab-ring-controls">
            <button type="button" aria-label="Previous project" onClick={() => controls.current?.step(-1)}>
              ←
            </button>
            <button type="button" aria-label="Next project" onClick={() => controls.current?.step(1)}>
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

import { useEffect, useState, type RefObject } from 'react';
import Lenis from 'lenis';
import { labMoment } from './lab-analytics';
import { clamp, journeyStage, roleOrbit, type LabSection, type LabStore, type SectionKey } from './lab-store';

/** How far, in viewports, the scroll target may run ahead of the page. */
const MAX_LEAD = 0.42;
/** Wheel events closer together than this belong to one gesture (including trackpad momentum). */
const GESTURE_GAP = 170;
/** How long a chapter absorbs the momentum of the gesture that brought the page to it. */
const SETTLE_MS = 450;

/**
 * Where chapters come to rest: each section's arrival, and for content taller than the screen,
 * the point where it has scrolled to its end and starts to hold.
 */
function chapterStops() {
  return Array.from(document.querySelectorAll<HTMLElement>('.lab-section')).flatMap((section) => {
    const top = section.getBoundingClientRect().top + scrollY;
    const overflow = (section.querySelector<HTMLElement>('.lab-hold')?.offsetHeight ?? 0) - innerHeight;
    return overflow > 1 ? [top, top + overflow] : [top];
  });
}

/** Stops a wheel event without moving the page. */
function swallow(event: Event) {
  if (event.cancelable) event.preventDefault();
  return false;
}

/**
 * Smooth scrolling with a speed limit and a detent at every chapter. However hard the wheel is
 * flicked, the page glides at a readable pace and one gesture never carries it past the next
 * chapter's resting point; the next gesture moves on. Hand-overs therefore always play in full.
 */
function calmScroll() {
  let lastWheel = 0;
  let settledAt: number | null = null;
  const lenis: Lenis = new Lenis({
    autoRaf: true,
    lerp: 0.07,
    wheelMultiplier: 0.8,
    virtualScroll: (data) => {
      if (!data.event.type.includes('wheel') || !data.deltaY) return true;
      const now = performance.now();
      const fresh = now - lastWheel > GESTURE_GAP;
      lastWheel = now;
      const down = data.deltaY > 0;
      const position = lenis.animatedScroll;
      const stops = chapterStops();
      const resting = stops.some((stop) => Math.abs(stop - position) < 2);
      settledAt = resting ? (settledAt ?? now) : null;
      // Momentum left over from the gesture that arrived here is absorbed for a moment, never
      // longer: a visitor who keeps scrolling simply carries on.
      if (resting && !fresh && settledAt !== null && now - settledAt < SETTLE_MS) return swallow(data.event);
      const room = MAX_LEAD * innerHeight;
      const lead = lenis.targetScroll - position;
      let delta = down
        ? Math.min(data.deltaY, Math.max(0, room - lead))
        : Math.max(data.deltaY, Math.min(0, -room - lead));
      const next = down
        ? stops.find((stop) => stop > position + 2)
        : stops.findLast((stop) => stop < position - 2);
      if (
        next !== undefined &&
        (down ? lenis.targetScroll + delta > next : lenis.targetScroll + delta < next)
      )
        delta = next - lenis.targetScroll;
      // A zero delta would make Lenis step aside and let the browser scroll natively.
      if (Math.abs(delta) < 0.5) return swallow(data.event);
      data.deltaY = delta;
      return true;
    },
  });
  return lenis;
}

export function useLabScroll(
  root: RefObject<HTMLElement | null>,
  sections: LabSection[],
  store: LabStore,
  reduced: boolean,
) {
  const [active, setActive] = useState<SectionKey | undefined>(sections[0]?.key);
  const [activeRole, setActiveRole] = useState(-1);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const elements = sections.flatMap(({ key }) => {
      const el = container.querySelector<HTMLElement>(`#lab-${key}`);
      return el ? [{ key, el }] : [];
    });
    const coarse = matchMedia('(any-pointer: coarse)');
    store.update({ stageKeys: elements.map(({ key }) => key) });
    const roles = Array.from(container.querySelectorAll<HTMLElement>('[data-lab-role]'));
    let lenis: Lenis | null = null;
    const configure = () => {
      lenis?.destroy();
      lenis = reduced || coarse.matches ? null : calmScroll();
    };
    configure();
    coarse.addEventListener('change', configure);
    store.update({
      navigate: (key) => {
        const el = elements.find((item) => item.key === key)?.el;
        if (!el) return;
        if (lenis) lenis.scrollTo(scrollY + el.getBoundingClientRect().top);
        else
          window.scrollTo({
            top: scrollY + el.getBoundingClientRect().top,
            behavior: reduced ? 'instant' : 'smooth',
          });
      },
    });
    let lastY = scrollY;
    let frame = 0;
    let current: SectionKey | undefined;
    let currentRole = -1;
    const measure = () => {
      frame = 0;
      const h = Math.max(1, innerHeight);
      const time = performance.now();
      store.update({
        velocity: (scrollY - lastY) / Math.max(8, time - store.measuredAt),
        measuredAt: time,
        progress: clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - h)),
      });
      container.style.setProperty('--lab-page', store.progress.toFixed(4));
      lastY = scrollY;
      let best = -1;
      let next = current;
      let nearest = -1;
      const rects = elements.map(({ key, el }) => {
        const rect = el.getBoundingClientRect();
        const section = store.measureSection(key, rect.top, rect.height, h);
        // Page content follows the same progress through CSS, so held sections keep moving.
        if (section.nearby) el.style.setProperty('--lab-through', section.through.toFixed(4));
        if (key === 'skills' && section.coverage > 0) store.constellation.measure();
        if (key === 'experience' && section.coverage > 0) {
          roles.forEach((role, i) => {
            const card = role.getBoundingClientRect();
            store.roleOffsets[i] = (card.top + card.height / 2) / h - 0.5;
            if (nearest < 0 || Math.abs(store.roleOffsets[i]) < Math.abs(store.roleOffsets[nearest]))
              nearest = i;
          });
          store.update({ orbit: roleOrbit(store.roleOffsets) });
        }
        if (section.coverage > best) {
          best = section.coverage;
          next = key;
        }
        return rect;
      });
      store.update({ stage: journeyStage(rects, h) });
      const resting = store.stageKeys[Math.round(store.stage)];
      const flight = Math.sin(Math.PI * (store.stage - Math.floor(store.stage)));
      store.score?.(resting === 'portrait' ? 1 : resting === 'hero' ? 0.8 : Math.max(0.3, flight));
      if (next !== current) {
        current = next;
        setActive(next);
      }
      if (nearest !== currentRole) {
        currentRole = nearest;
        setActiveRole(nearest);
      }
      store.invalidate?.();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const resize = new ResizeObserver(schedule);
    const intersection = new IntersectionObserver(schedule, { rootMargin: '100% 0px' });
    for (const { el } of elements) {
      resize.observe(el);
      intersection.observe(el);
    }
    roles.forEach((role) => resize.observe(role));
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      store.update({ navigate: null });
      store.clearSections();
      cancelAnimationFrame(frame);
      coarse.removeEventListener('change', configure);
      lenis?.destroy();
      resize.disconnect();
      intersection.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [root, sections, store, reduced]);
  return { active, activeRole };
}

export function useLabPointer(store: LabStore, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const pointer = store.pointer;
    let timer = 0;
    let origin: { x: number; y: number; id: number } | null = null;
    const release = () => {
      clearTimeout(timer);
      origin = null;
      pointer.pressed = false;
    };
    const move = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / innerHeight) * 2;
      pointer.inside = true;
      if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 10 && e.pointerType === 'touch')
        release();
    };
    const down = (e: PointerEvent) => {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        !(e.target instanceof Element) ||
        !e.target.closest('#lab-portrait') ||
        e.target.closest('button:not([data-lab-scatter]),a,input')
      )
        return;
      move(e);
      origin = { x: e.clientX, y: e.clientY, id: e.pointerId };
      const press = () => {
        pointer.pressed = true;
        labMoment('scatter', 'face');
        store.cue?.('scatter');
      };
      if (e.pointerType === 'touch') timer = window.setTimeout(press, 330);
      else press();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === origin?.id) release();
      if (e.pointerType === 'touch') pointer.inside = false;
    };
    const leave = () => {
      release();
      pointer.inside = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      leave();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, [store, enabled]);
}

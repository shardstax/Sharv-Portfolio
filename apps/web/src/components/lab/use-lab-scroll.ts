import { useEffect, useState, type RefObject } from 'react';
import Lenis from 'lenis';
import { clamp, journeyStage, roleOrbit, type LabSection, type LabStore, type SectionKey } from './lab-store';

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
      lenis = reduced || coarse.matches ? null : new Lenis({ autoRaf: true, duration: 1.05 });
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
      lastY = scrollY;
      let best = -1;
      let next = current;
      let nearest = -1;
      const rects = elements.map(({ key, el }) => {
        const rect = el.getBoundingClientRect();
        const section = store.measureSection(key, rect.top, rect.height, h);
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
      if (e.pointerType === 'touch')
        timer = window.setTimeout(() => {
          pointer.pressed = true;
        }, 330);
      else pointer.pressed = true;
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

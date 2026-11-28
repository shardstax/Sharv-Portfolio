import { useEffect, type RefObject } from 'react';
import { clamp } from '../lab-store';

const CONTROLS = '.lab-button, .lab-skip, .lab-bar :is(a, button), .lab-rail a, .lab-gallery button';
const MAX_OFFSET = 8;
const STIFFNESS = 24;

type Axis = { offset: number; speed: number; target: number };
const axis = (): Axis => ({ offset: 0, speed: 0, target: 0 });

function advance(axis: Axis, elapsed: number) {
  // Critical damping keeps the spring's response consistent across refresh rates.
  const distance = axis.offset - axis.target;
  const slope = axis.speed + STIFFNESS * distance;
  const decay = Math.exp(-STIFFNESS * elapsed);
  axis.offset = axis.target + (distance + slope * elapsed) * decay;
  axis.speed = (axis.speed - STIFFNESS * slope * elapsed) * decay;
  if (Math.abs(axis.offset - axis.target) > 0.025 || Math.abs(axis.speed) > 0.2) return true;
  axis.offset = axis.target;
  axis.speed = 0;
  return false;
}

function controlAt(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>(CONTROLS) : null;
}

function reset(element: HTMLElement) {
  element.removeAttribute('data-lab-magnet');
  element.style.removeProperty('--lab-magnet-x');
  element.style.removeProperty('--lab-magnet-y');
}

export function useLabMagnets(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const container = root.current;
    if (!container || !enabled) return;
    const springs = new Map<HTMLElement, { x: Axis; y: Axis }>();
    let pointer: { element: HTMLElement; x: number; y: number } | null = null;
    let frame = 0;
    let lastTime = 0;
    let needsMeasure = false;

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    function paint(time: number) {
      frame = 0;
      const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60;
      if (pointer && needsMeasure) {
        const { element, x, y } = pointer;
        const spring = springs.get(element) ?? { x: axis(), y: axis() };
        const tile = element.closest('.lab-gallery') && element.parentElement;
        const rect = (tile || element).getBoundingClientRect();
        const width = tile ? element.offsetWidth : rect.width;
        const height = tile ? element.offsetHeight : rect.height;
        const left = rect.left - (tile ? 0 : spring.x.offset);
        const top = rect.top - (tile ? 0 : spring.y.offset);
        spring.x.target = clamp(((x - left) / Math.max(1, width)) * 2 - 1, -1, 1) * MAX_OFFSET;
        spring.y.target = clamp(((y - top) / Math.max(1, height)) * 2 - 1, -1, 1) * MAX_OFFSET;
        springs.set(element, spring);
      }
      needsMeasure = false;

      let moving = false;
      for (const [element, { x, y }] of springs) {
        const held = element === pointer?.element;
        if (!held) x.target = y.target = 0;
        const movingX = advance(x, elapsed);
        const movingY = advance(y, elapsed);
        if (!held && !movingX && !movingY) {
          reset(element);
          springs.delete(element);
          continue;
        }
        element.dataset.labMagnet = '';
        element.style.setProperty('--lab-magnet-x', String(x.offset));
        element.style.setProperty('--lab-magnet-y', String(y.offset));
        moving ||= movingX || movingY;
      }
      lastTime = moving ? time : 0;
      if (moving) schedule();
    }

    const release = () => {
      if (!pointer) return;
      pointer = null;
      schedule();
    };
    const move = (event: PointerEvent) => {
      if (!event.isPrimary || event.pointerType === 'touch') return;
      const element = controlAt(event.target);
      if (!element || element.matches(':disabled')) {
        release();
        return;
      }
      pointer = { element, x: event.clientX, y: event.clientY };
      needsMeasure = true;
      schedule();
    };
    const out = (event: PointerEvent) => {
      if (
        pointer &&
        controlAt(event.target) === pointer.element &&
        controlAt(event.relatedTarget) !== pointer.element
      )
        release();
    };
    container.addEventListener('pointermove', move, { passive: true });
    container.addEventListener('pointerout', out);
    container.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerout', out);
      container.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      cancelAnimationFrame(frame);
      springs.forEach((_, element) => reset(element));
    };
  }, [enabled, root]);
}

import { useEffect, type RefObject } from 'react';

const PANELS = '.lab-panel';
/** The largest lean, in degrees, at the panel's edge. */
const MAX_TILT = 5;

/**
 * Panels lean towards the pointer in perspective, with a soft glare where the light would catch
 * them, and settle back when the pointer leaves. CSS eases the movement.
 */
export function useLabTilt(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const container = root.current;
    if (!container || !enabled) return;
    let current: HTMLElement | null = null;
    const release = () => {
      current?.removeAttribute('data-tilt');
      current = null;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const panel = event.target instanceof Element ? event.target.closest<HTMLElement>(PANELS) : null;
      if (panel !== current) release();
      if (!panel) return;
      current = panel;
      const bounds = panel.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      panel.dataset.tilt = '';
      panel.style.setProperty('--tilt-x', `${(-y * MAX_TILT * 2).toFixed(2)}deg`);
      panel.style.setProperty('--tilt-y', `${(x * MAX_TILT * 2).toFixed(2)}deg`);
      panel.style.setProperty('--glare-x', `${((x + 0.5) * 100).toFixed(1)}%`);
      panel.style.setProperty('--glare-y', `${((y + 0.5) * 100).toFixed(1)}%`);
    };
    container.addEventListener('pointermove', move, { passive: true });
    container.addEventListener('pointerleave', release);
    return () => {
      release();
      container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerleave', release);
    };
  }, [root, enabled]);
}

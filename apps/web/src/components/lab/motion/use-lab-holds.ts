import { useEffect, type RefObject } from 'react';
import type { LabSection } from '../lab-store';

/**
 * Each section's content sticks while the visitor scrolls through a little extra room after it,
 * so every chapter rests on screen for a moment before the next one arrives. Content taller than
 * the screen first scrolls to its end, then rests there.
 */
export function useLabHolds(root: RefObject<HTMLElement | null>, sections: LabSection[]) {
  useEffect(() => {
    const holds = Array.from(root.current?.querySelectorAll<HTMLElement>('.lab-hold') ?? []);
    if (!holds.length) return;
    const fit = () => {
      for (const hold of holds)
        hold.style.setProperty('--lab-hold-top', `${Math.min(0, innerHeight - hold.offsetHeight)}px`);
    };
    const resize = new ResizeObserver(fit);
    holds.forEach((hold) => resize.observe(hold));
    window.addEventListener('resize', fit);
    fit();
    return () => {
      resize.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [root, sections]);
}

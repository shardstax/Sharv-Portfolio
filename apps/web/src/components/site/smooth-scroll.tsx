'use client';

import {useEffect} from 'react';
import Lenis from 'lenis';

type Global = typeof globalThis & {pfLenis?: Lenis};

/** Scrolls through Lenis when it is active, natively otherwise. */
export function scrollToY(top: number) {
  const lenis = (globalThis as Global).pfLenis;
  if (lenis) lenis.scrollTo(top, {duration: 1.1});
  else window.scrollTo({top, behavior: 'smooth'});
}

export function scrollToElement(element: Element, offset = 0) {
  const lenis = (globalThis as Global).pfLenis;
  if (lenis) lenis.scrollTo(element as HTMLElement, {offset, duration: 1.1});
  else element.scrollIntoView({behavior: 'smooth', block: 'start'});
}

/**
 * Inertial wheel scrolling for the public site. Touch devices keep native scrolling,
 * and it switches off entirely for reduced motion or the site's "Reduce motion" toggle.
 */
export function SmoothScroll() {
  useEffect(() => {
    let lenis: Lenis | null = null;
    let frame = 0;
    const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.quietMotion === 'true';
    const start = () => {
      if (lenis || quiet()) return;
      lenis = new Lenis({
        duration: 1.05,
        easing: t => 1 - Math.pow(1 - t, 4),
        smoothWheel: true,
        anchors: true, // scroll-padding-top already keeps sections clear of the nav
        // Dialogs, the command menu and scrollable panels keep their own native scrolling.
        prevent: node => !!node.closest?.('dialog, .pf-palette-backdrop, [data-lenis-prevent]'),
      });
      (globalThis as Global).pfLenis = lenis;
      const raf = (time: number) => { lenis?.raf(time); frame = requestAnimationFrame(raf); };
      frame = requestAnimationFrame(raf);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      lenis?.destroy();
      lenis = null;
      delete (globalThis as Global).pfLenis;
    };
    const sync = () => (quiet() ? stop() : start());
    start();
    window.addEventListener('portfolio-motion-change', sync);
    return () => { window.removeEventListener('portfolio-motion-change', sync); stop(); };
  }, []);
  return null;
}

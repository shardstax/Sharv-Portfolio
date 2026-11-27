'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Progressive motion for the public site.
 * - [data-reveal] elements fade up once as they enter the viewport. Content is
 *   fully visible without JavaScript, and anything already on screen is shown
 *   immediately so nothing flashes or stays hidden on a fast scroll.
 * - .pf-spot elements receive --mx/--my so CSS can draw a cursor spotlight.
 */
export function SiteMotion() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)'));
    const reduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.quietMotion === 'true';
    if (reduced || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-in'));
      return;
    }
    const fold = window.innerHeight * 0.95;
    items.forEach((item) => {
      if (item.getBoundingClientRect().top < fold) item.classList.add('is-in');
    });
    root.classList.add('pf-js');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.01 },
    );
    items.filter((item) => !item.classList.contains('is-in')).forEach((item) => observer.observe(item));
    // Sections that mount later (e.g. after a client fetch) must be revealed too.
    const watch = new MutationObserver(() => {
      document
        .querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in):not([data-observed])')
        .forEach((item) => {
          item.dataset.observed = '';
          observer.observe(item);
        });
    });
    items.forEach((item) => {
      item.dataset.observed = '';
    });
    watch.observe(document.body, { childList: true, subtree: true });
    // Safety net: if someone jumps far down the page, show everything soon after.
    const reveal = () =>
      document.querySelectorAll('[data-reveal]').forEach((item) => item.classList.add('is-in'));
    const onHash = () => setTimeout(reveal, 900);
    window.addEventListener('hashchange', onHash);
    return () => {
      observer.disconnect();
      watch.disconnect();
      window.removeEventListener('hashchange', onHash);
    };
  }, [pathname]);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      frame = 0;
      if (!last) return;
      const element = last.target as Element | null;
      const card = element?.closest?.<HTMLElement>('.pf-spot');
      if (card) {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${last.clientX - box.left}px`);
        card.style.setProperty('--my', `${last.clientY - box.top}px`);
      }
      // The hero grid lights up around the cursor.
      const hero = document.querySelector<HTMLElement>('.pf-hero');
      if (hero) {
        const box = hero.getBoundingClientRect();
        const inside = last.clientY >= box.top && last.clientY <= box.bottom;
        hero.style.setProperty('--gx', `${last.clientX - box.left}px`);
        hero.style.setProperty('--gy', `${last.clientY - box.top}px`);
        hero.style.setProperty('--glow', inside ? '1' : '0');
      }
    };
    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  // The first-visit intro plays once; afterwards normal entrance animations apply.
  useEffect(() => {
    // Switching to "done" (rather than removing the flag) keeps elements in place without replaying any animation.
    // The boot screen (preloader.tsx) now drives the intro: wait → play → done.
    return undefined;
  }, []);

  return null;
}

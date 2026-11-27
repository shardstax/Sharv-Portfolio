'use client';

import { useEffect } from 'react';

const MIN_MS = 1400; // one full slide of the tiles; short enough not to annoy
const MAX_MS = 2800; // never hold a visitor longer than this
let mounted = 0; // React remounts once in development; only a real unmount should end the sequence

/**
 * Boot screen for the first full load of the homepage. It is server-rendered and shown by CSS
 * (html[data-intro='wait']) before any JavaScript runs. Once fonts and the page are ready it
 * hands over to the landing animation (data-intro='play'), so that runs on a settled page.
 */
export function Preloader({ initials }: { initials: string }) {
  useEffect(() => {
    const root = document.documentElement;
    mounted++;
    if (root.dataset.intro !== 'wait')
      return () => {
        mounted--;
      };
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) => new Promise<void>((resolve) => timers.push(setTimeout(resolve, ms)));
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', () => resolve(), { once: true });
    });
    const frames = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    (async () => {
      const elapsed = () => performance.now();
      await Promise.race([
        Promise.all([document.fonts?.ready, loaded]),
        wait(Math.max(0, MAX_MS - 400 - elapsed())),
      ]);
      await wait(Math.max(0, MIN_MS - elapsed()));
      if (cancelled) return;
      root.dataset.preload = 'ready'; // progress bar completes, "ready" line appears
      await wait(380);
      await frames();
      if (cancelled || root.dataset.intro !== 'wait') return;
      window.scrollTo(0, 0);
      root.dataset.intro = 'play'; // boot screen lifts away, landing animation starts
      await wait(3400); // the three beats finish by ~3.3s
      if (!cancelled) root.dataset.intro = 'done';
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      mounted--;
      // Leaving mid-sequence must never leave the boot screen (or a replaying curtain) behind.
      setTimeout(() => {
        if (!mounted && (root.dataset.intro === 'wait' || root.dataset.intro === 'play'))
          root.dataset.intro = 'done';
      }, 100);
    };
  }, []);

  return (
    <div className="pf-preloader" aria-hidden="true">
      <div className="pf-boot">
        <div className="pf-tiles">
          <i />
          <i />
          <i />
        </div>
        <p className="pf-boot-title">
          compiling portfolio
          <span className="pf-boot-dots">
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </p>
        <div className="pf-boot-meter">
          <span className="pf-boot-bar">
            <i />
          </span>
          <span className="pf-boot-pct" />
        </div>
      </div>
      <span className="pf-boot-sign">{initials}</span>
    </div>
  );
}

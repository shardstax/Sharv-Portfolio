'use client';

import { Children, useCallback, useEffect, useRef, useState } from 'react';
import { scrollToY } from './smooth-scroll';

/**
 * Shows projects two at a time. On large screens the section pins while scrolling,
 * and each further screen of scroll swaps in the next pair. Small screens, short
 * screens and reduced motion get an ordinary stacked grid.
 */
export function ProjectShowcase({ children }: { children: React.ReactNode }) {
  const cards = Children.toArray(children);
  const pairs: React.ReactNode[][] = [];
  for (let i = 0; i < cards.length; i += 2) pairs.push(cards.slice(i, i + 2));
  const outer = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (pairs.length < 2) return;
    const query = window.matchMedia(
      '(min-width: 861px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)',
    );
    const update = () => setPinned(query.matches && document.documentElement.dataset.quietMotion !== 'true');
    update();
    query.addEventListener('change', update);
    window.addEventListener('portfolio-motion-change', update);
    return () => {
      query.removeEventListener('change', update);
      window.removeEventListener('portfolio-motion-change', update);
    };
  }, [pairs.length]);

  const progressTo = useCallback(
    (index: number) => {
      const el = outer.current;
      if (!el) return 0;
      const travel = el.offsetHeight - window.innerHeight;
      return el.getBoundingClientRect().top + window.scrollY + travel * ((index + 0.5) / pairs.length);
    },
    [pairs.length],
  );

  useEffect(() => {
    if (!pinned) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = outer.current;
        if (!el) return;
        const travel = el.offsetHeight - window.innerHeight;
        const progress = Math.min(0.9999, Math.max(0, -el.getBoundingClientRect().top / Math.max(travel, 1)));
        setActive(Math.floor(progress * pairs.length));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pinned, pairs.length]);

  if (pairs.length < 2 || !pinned) {
    return (
      <div className="pf-showcase is-static">
        {pairs.map((pair, i) => (
          <div className="pf-pair" key={i}>
            {pair}
          </div>
        ))}
      </div>
    );
  }

  const go = (index: number) => scrollToY(progressTo(index));

  return (
    <div
      className="pf-showcase is-pinned"
      ref={outer}
      style={{ '--pairs': pairs.length } as React.CSSProperties}
    >
      <div className="pf-showcase-stage">
        <div className="pf-showcase-bar">
          <span className="pf-showcase-count">
            {active * 2 + 1}–{Math.min(active * 2 + 2, cards.length)} <span>of {cards.length}</span>
          </span>
          <span className="pf-showcase-dots">
            {pairs.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show projects ${i * 2 + 1} to ${Math.min(i * 2 + 2, cards.length)}`}
                aria-current={i === active ? 'true' : undefined}
                onClick={() => go(i)}
              />
            ))}
          </span>
          <span className="pf-showcase-hint">Scroll to flip through</span>
        </div>
        <div className="pf-showcase-frames">
          {pairs.map((pair, i) => (
            <div
              key={i}
              className="pf-pair"
              data-state={i === active ? 'active' : i < active ? 'before' : 'after'}
              onFocusCapture={() => {
                if (i !== active) go(i);
              }}
            >
              {pair}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useLayoutEffect, useRef } from 'react';
import type { SectionKey } from '../lab-store';

const GLYPHS = '01+·/×';
const SWEEP_MS = 700;
const SCRAMBLE_MS = 350;

export function LabChapter({
  active,
  index,
  title,
  motion,
}: {
  active?: SectionKey;
  index: number;
  title?: string;
  motion: boolean;
}) {
  const previous = useRef(active);
  const sweep = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const scrambledNumber = useRef<HTMLSpanElement>(null);
  const scrambledTitle = useRef<HTMLSpanElement>(null);
  const number = String(index + 1).padStart(2, '0');

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = active;
    const row = label.current;
    const digitLayer = scrambledNumber.current;
    const titleLayer = scrambledTitle.current;
    if (!motion || !from || !active || from === active || !title || !row || !digitLayer || !titleLayer)
      return;

    const animation = sweep.current?.animate?.(
      [
        { transform: 'translateY(-85%)', opacity: 0 },
        { opacity: 0.8, offset: 0.24 },
        { opacity: 0.65, offset: 0.7 },
        { transform: 'translateY(85%)', opacity: 0 },
      ],
      { duration: SWEEP_MS, easing: 'cubic-bezier(0.32, 0.05, 0.24, 1)' },
    );
    const glyphs = Array.from(title);
    const start = performance.now();
    let frame = 0;
    let lastTick = -1;
    const settle = () => {
      row.removeAttribute('data-lab-scrambling');
      digitLayer.textContent = '';
      titleLayer.textContent = '';
    };
    const paint = (now: number) => {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= SCRAMBLE_MS) {
        settle();
        return;
      }
      const tick = Math.floor(elapsed / 35);
      if (tick !== lastTick) {
        lastTick = tick;
        const settled = Math.floor((elapsed / SCRAMBLE_MS) * glyphs.length);
        digitLayer.textContent =
          elapsed > 110 ? number : String((index * 13 + tick * 7) % 100).padStart(2, '0');
        titleLayer.textContent = glyphs
          .map((glyph, i) =>
            i < settled || /\s/u.test(glyph) ? glyph : GLYPHS[(i * 5 + tick) % GLYPHS.length],
          )
          .join('');
      }
      frame = requestAnimationFrame(paint);
    };
    row.setAttribute('data-lab-scrambling', '');
    paint(start);
    return () => {
      animation?.cancel();
      cancelAnimationFrame(frame);
      settle();
    };
  }, [active, index, motion, number, title]);

  if (index < 0) return null;
  return (
    <>
      <div className="lab-chapter-sweep" ref={sweep} aria-hidden="true" />
      <div className="lab-index" ref={label}>
        <b className="lab-chapter-text">
          <span>{number}</span>
          <span className="lab-chapter-scramble" ref={scrambledNumber} aria-hidden="true" />
        </b>
        <i aria-hidden="true">—</i>
        <span className="lab-chapter-text">
          <span>{title}</span>
          <span className="lab-chapter-scramble" ref={scrambledTitle} aria-hidden="true" />
        </span>
      </div>
    </>
  );
}

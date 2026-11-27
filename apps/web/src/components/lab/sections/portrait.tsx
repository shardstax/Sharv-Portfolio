import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { LabSettings } from '@/server/validation';
import type { LabStore } from '../lab-store';

const glyphs = '01:/+·=<>*';
function Reveal({ text, highlight, animate }: { text: string; highlight: string; animate: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  useEffect(() => {
    const el = heading.current;
    if (!el || !animate || !text) return;
    let frame = 0;
    const duration = (text.split('\n').length - 1) * 140 + 520;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const run = (now: number) => {
          const t = now - start;
          setElapsed(t < duration ? t : null);
          if (t < duration) frame = requestAnimationFrame(run);
        };
        frame = requestAnimationFrame(run);
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [text, animate]);
  const start = highlight ? text.indexOf(highlight) : -1;
  return (
    <h2 ref={heading} className="lab-principle" aria-label={text || 'Principle'}>
      {Array.from(text.matchAll(/^([^\n]*)$/gm), (match, i) => {
        const line = match[1];
        const offset = match.index;
        const progress =
          elapsed === null || !animate ? 1 : Math.max(0, Math.min(1, (elapsed - i * 140) / 520));
        const settled = Math.ceil(line.length * progress);
        const visible =
          line.slice(0, settled) +
          line
            .slice(settled)
            .replace(/\S/g, (_, j) => glyphs[(j + i + Math.floor((elapsed ?? 0) / 48)) % glyphs.length]);
        const from = Math.max(0, start - offset),
          to = Math.min(line.length, start + highlight.length - offset);
        return (
          <span
            className="lab-principle-line"
            aria-hidden="true"
            key={i}
            style={{ opacity: progress === 0 ? 0 : 1 }}
          >
            {start >= 0 && to > from ? (
              <>
                {visible.slice(0, from)}
                <em>{visible.slice(from, to)}</em>
                {visible.slice(to)}
              </>
            ) : (
              visible
            )}
          </span>
        );
      })}
    </h2>
  );
}

export function Portrait({
  copy,
  portrait,
  staticMode,
  orb,
  reduced,
  store,
}: {
  copy: LabSettings['copy'];
  portrait: LabSettings['portrait'];
  staticMode: boolean;
  orb: boolean;
  reduced: boolean;
  store: LabStore;
}) {
  const [failed, setFailed] = useState(false);
  const photo = !!portrait.frontMediaId && (staticMode ? !failed : !orb);
  return (
    <div className="lab-stage lab-portrait-stage" data-photo={photo}>
      {staticMode && photo && (
        <div className="lab-photo">
          <Image
            unoptimized
            fill
            sizes="(max-width: 720px) 90vw, 42vw"
            src={`/api/v1/public/media/${portrait.frontMediaId}`}
            alt={portrait.alt}
            onError={() => setFailed(true)}
          />
        </div>
      )}
      {!staticMode && photo && portrait.alt && <span className="lab-sr">{portrait.alt}</span>}
      <div className="lab-portrait-copy">
        <p className="lab-label">Principle</p>
        <Reveal text={copy.principle} highlight={copy.principleHighlight} animate={!staticMode && !reduced} />
        {copy.drives && <p className="lab-drives">{copy.drives}</p>}
      </div>
      {!staticMode && !reduced && (
        <button
          className="lab-scatter"
          type="button"
          data-lab-scatter
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              store.scatter(true);
            }
          }}
          onKeyUp={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              store.scatter(false);
            }
          }}
          onBlur={() => store.scatter(false)}
        >
          Hold to scatter
        </button>
      )}
    </div>
  );
}

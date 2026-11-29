import Image from 'next/image';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import type { LabSettings } from '@/server/validation';
import { labMoment } from '../lab-analytics';
import type { LabStore } from '../lab-store';

function Principle({ text, highlight }: { text: string; highlight: string }) {
  const start = highlight ? text.indexOf(highlight) : -1;
  if (!text) return null;
  const lines = text.split('\n').length;
  return (
    <p className="lab-principle">
      <span className="lab-sr">{text}</span>
      {Array.from(text.matchAll(/^([^\n]*)$/gm), (match, i) => {
        const line = match[1];
        const offset = match.index;
        const from = Math.max(0, start - offset),
          to = Math.min(line.length, start + highlight.length - offset);
        return (
          <span
            className="lab-principle-line"
            aria-hidden="true"
            key={i}
            data-reveal="line"
            style={{ '--lab-line': i, '--lab-lines': lines } as CSSProperties}
          >
            <span className="lab-reveal-line">
              {start >= 0 && to > from ? (
                <>
                  {line.slice(0, from)}
                  <em>{line.slice(from, to)}</em>
                  {line.slice(to)}
                </>
              ) : (
                line
              )}
            </span>
          </span>
        );
      })}
    </p>
  );
}

export function Portrait({
  copy,
  portrait,
  staticMode,
  orb,
  reduced,
  store,
  name,
  footerLine,
  mainSiteLink,
}: {
  copy: LabSettings['copy'];
  portrait: LabSettings['portrait'];
  staticMode: boolean;
  orb: boolean;
  reduced: boolean;
  store: LabStore;
  name: string;
  footerLine: string;
  mainSiteLink: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const photo = !!portrait.frontMediaId && (staticMode ? !failed : !orb);
  return (
    <div className="lab-finale">
      <div
        className="lab-stage lab-portrait-stage"
        data-photo={photo}
        data-cursor-label={staticMode || reduced ? undefined : 'Hold'}
      >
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
        <div className="lab-portrait-copy" data-reveal-group>
          <h2 className="lab-label" data-reveal>
            Principle
          </h2>
          <Principle text={copy.principle} highlight={copy.principleHighlight} />
          {copy.drives && (
            <p className="lab-drives" data-reveal>
              {copy.drives}
            </p>
          )}
          {!staticMode && !reduced && (
            <button
              className="lab-scatter"
              type="button"
              data-lab-scatter
              data-reveal
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  if (!event.repeat) {
                    labMoment('scatter', 'face');
                    store.cue?.('scatter');
                  }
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
        <footer className="lab-footer" data-reveal-group>
          {footerLine && (
            <p className="lab-footer-line" data-reveal>
              {footerLine}
            </p>
          )}
          <div className="lab-footer-meta" data-reveal>
            {mainSiteLink && (
              <Link className="lab-back" href="/">
                <span aria-hidden="true">←</span> Back to main site
              </Link>
            )}
            <p>
              © {new Date().getFullYear()} {name}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

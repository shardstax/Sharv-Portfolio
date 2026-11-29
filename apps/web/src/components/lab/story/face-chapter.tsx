'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { LabSettings } from '@/server/validation';
import { labMoment } from '../lab-analytics';
import type { LabStore } from '../lab-store';
import type { Chapter } from './chapters';
import { ChapterLink, type OpenDrawer } from './chapter-link';
import { ChapterNumber, ChapterTitle } from './chapter';

function ScatterButton({ store }: { store: LabStore }) {
  return (
    <button
      className="lab-scatter"
      type="button"
      data-lab-scatter
      data-reveal
      onKeyDown={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) {
          labMoment('scatter', 'face');
          store.cue?.('scatter');
        }
        store.scatter(true);
      }}
      onKeyUp={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        store.scatter(false);
      }}
      onBlur={() => store.scatter(false)}
    >
      Hold to scatter
    </button>
  );
}

/**
 * The finale: the face in particles on the left (or the still photo without WebGL), the chapter's
 * sentence and line on the right, and the page's footer closing the same screen.
 */
export function FaceChapter({
  chapter,
  portrait,
  staticMode,
  orb,
  reduced,
  store,
  name,
  footerLine,
  mainSiteLink,
  onOpen,
}: {
  chapter: Chapter;
  portrait: LabSettings['portrait'];
  staticMode: boolean;
  orb: boolean;
  reduced: boolean;
  store: LabStore;
  name: string;
  footerLine: string;
  mainSiteLink: boolean;
  onOpen: OpenDrawer;
}) {
  const [failed, setFailed] = useState(false);
  const photo = !!portrait.frontMediaId && (staticMode ? !failed : !orb);
  const { number, title, line, link } = chapter;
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
          <ChapterNumber number={number} />
          {title && <ChapterTitle title={title} />}
          {line && (
            <p className="lab-drives" data-reveal>
              {line}
            </p>
          )}
          {link && <ChapterLink link={link} onOpen={onOpen} />}
          {!staticMode && !reduced && <ScatterButton store={store} />}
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

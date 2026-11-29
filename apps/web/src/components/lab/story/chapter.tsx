import type { ReactNode } from 'react';
import type { Chapter } from './chapters';
import { ChapterLink, type OpenDrawer } from './chapter-link';

/** The ghosted outline number behind a chapter's text. */
export function ChapterNumber({ number }: { number: string }) {
  return (
    <span className="lab-chapter-number" aria-hidden="true">
      {number}
    </span>
  );
}

export function ChapterTitle({ title }: { title: string }) {
  return (
    <h2 className="lab-chapter-title" data-reveal="line">
      <span className="lab-reveal-line">{title}</span>
    </h2>
  );
}

/**
 * Crop marks around the area the chapter's particle scene is drawn in, with a small figure
 * caption, as on an engineering drawing. Purely decorative.
 */
function SceneBox({ number, note }: { number: string; note: string | null }) {
  return (
    <div className="lab-scene-box" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      {note && (
        <span className="lab-scene-note">
          Fig. {number} · {note}
        </span>
      )}
    </div>
  );
}

/** A chapter of the story: its sentence, small line and link beside the particle scene. */
export function StoryChapter({
  chapter,
  onOpen,
  children,
}: {
  chapter: Chapter;
  onOpen: OpenDrawer;
  /** Anything the chapter shows under its link, such as the contact details. */
  children?: ReactNode;
}) {
  const { number, title, line, link, note } = chapter;
  return (
    <div className="lab-stage lab-chapter-stage">
      <SceneBox number={number} note={note} />
      <div className="lab-chapter-copy" data-reveal-group>
        <ChapterNumber number={number} />
        {title && <ChapterTitle title={title} />}
        {line && (
          <p className="lab-chapter-line" data-reveal>
            {line}
          </p>
        )}
        {link && <ChapterLink link={link} onOpen={onOpen} />}
        {children}
      </div>
    </div>
  );
}

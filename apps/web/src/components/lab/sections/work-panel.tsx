'use client';

import { useLayoutEffect, useRef } from 'react';
import type { LabWork } from '../work';
import { WorkCover } from './work-cover';
import { WorkLinks } from './work-card';

/**
 * The expanded project. It grows out of the front card (a FLIP transform from the card's box),
 * traps focus as a modal dialog, and closes on Esc, the close button or a click outside.
 */
export function WorkPanel({
  work,
  from,
  reduced,
  onClose,
}: {
  work: LabWork;
  from: DOMRect | null;
  reduced: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const box = panel.current?.getBoundingClientRect();
    if (reduced || !from || !box?.width) return;
    const dx = from.left + from.width / 2 - (box.left + box.width / 2);
    const dy = from.top + from.height / 2 - (box.top + box.height / 2);
    const flight = panel.current?.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${from.width / box.width}, ${from.height / box.height})`,
          opacity: 0.72,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 540, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    return () => flight?.cancel();
  }, [from, reduced]);

  const titleId = `lab-work-${work.slug}-title`;
  return (
    <dialog
      ref={dialog}
      className="lab-work-dialog"
      data-lenis-prevent=""
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="lab-work-panel" ref={panel}>
        <button
          type="button"
          className="lab-work-close"
          aria-label="Close project"
          onClick={() => dialog.current?.close()}
        >
          <span aria-hidden="true">×</span>
        </button>
        <WorkCover work={work} />
        <div className="lab-work-panel-body">
          <p className="lab-label">Project</p>
          <h3 id={titleId}>{work.title}</h3>
          <p className="lab-work-summary">{work.summary}</p>
          {work.story.length > 0 && (
            <dl className="lab-work-story">
              {work.story.map((block, i) => (
                <div key={i}>
                  <dt>{block.label}</dt>
                  <dd>{block.text}</dd>
                </div>
              ))}
            </dl>
          )}
          <ul className="lab-chips" aria-label="Technologies">
            {work.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
          <WorkLinks work={work} />
        </div>
      </div>
    </dialog>
  );
}

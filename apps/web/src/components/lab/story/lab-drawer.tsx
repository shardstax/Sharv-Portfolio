'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { DrawerKind } from './chapters';

/**
 * A side drawer over the story. As a modal dialog it keeps focus inside and closes on Esc, the
 * close button or a click on the dimmed page; the caller puts focus back where it came from.
 * Lenis leaves its scrolling to the browser (data-lenis-prevent).
 */
export function LabDrawer({
  kind,
  kicker,
  title,
  onClose,
  children,
}: {
  kind: DrawerKind;
  kicker: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="lab-drawer"
      data-lab-drawer={kind}
      data-lenis-prevent=""
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="lab-drawer-panel">
        <header className="lab-drawer-head">
          <div>
            <p className="lab-label">{kicker}</p>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="lab-drawer-close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="lab-drawer-body">{children}</div>
      </div>
    </dialog>
  );
}

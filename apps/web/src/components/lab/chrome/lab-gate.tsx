import { useEffect, useRef, useState } from 'react';
import type { LabSettings } from '@/server/validation';

const flag = 'lab-boot-seen';

/** Whether this visit asks to enter, following the Studio setting. */
export function shouldAsk(mode: LabSettings['bootMode']) {
  if (mode !== 'first-visit') return mode === 'every-visit';
  for (const key of ['sessionStorage', 'localStorage'] as const) {
    try {
      if (window[key].getItem(flag)) return false;
    } catch {}
  }
  return true;
}

export function rememberVisit() {
  for (const key of ['sessionStorage', 'localStorage'] as const) {
    try {
      window[key].setItem(flag, '1');
    } catch {}
  }
}

export type GateStep = { label: string; done: boolean };

/**
 * The way in. While the Lab prepares (fonts, the name in particles, the portrait, the first
 * frame) it shows honest progress; once everything is ready it offers to enter with or without
 * sound, or steps aside on its own for returning visitors.
 */
export function LabGate({
  initials,
  steps,
  ready,
  ask,
  onEnter,
}: {
  initials: string;
  steps: GateStep[];
  ready: boolean;
  ask: boolean;
  onEnter: (withSound: boolean | null) => void;
}) {
  const primary = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  const done = steps.filter((step) => step.done).length;
  const progress = ready ? 1 : done / Math.max(1, steps.length);
  const current = steps.find((step) => !step.done)?.label ?? 'Ready';

  const enter = (withSound: boolean | null) => {
    if (leaving) return;
    setLeaving(true);
    onEnter(withSound);
  };

  useEffect(() => {
    if (!ready) return;
    if (ask) {
      primary.current?.focus({ preventScroll: true });
      return;
    }
    const timer = window.setTimeout(() => {
      setLeaving(true);
      onEnter(null);
    }, 350);
    return () => clearTimeout(timer);
  }, [ready, ask, onEnter]);

  return (
    <div
      className="lab-gate"
      role="dialog"
      aria-modal="true"
      aria-label="Entering the Lab"
      data-ready={ready}
      data-leaving={leaving || undefined}
      data-lenis-prevent
    >
      <div className="lab-gate-core">
        <p className="lab-gate-mark" aria-hidden="true">
          {initials}
        </p>
        <div
          className="lab-gate-meter"
          role="progressbar"
          aria-label="Loading the Lab"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>
        <p className="lab-gate-status" aria-live="polite">
          <span>{String(Math.round(progress * 100)).padStart(3, '0')}</span>
          {ready ? (ask ? 'Ready when you are' : 'Entering') : current}
        </p>
        {ready && ask && (
          <div className="lab-gate-choices">
            <button
              ref={primary}
              type="button"
              className="lab-button lab-button-primary"
              onClick={() => enter(true)}
            >
              Enter with sound
            </button>
            <button type="button" className="lab-button" onClick={() => enter(false)}>
              Enter quietly
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

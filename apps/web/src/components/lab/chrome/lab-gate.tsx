import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { GateInstrument } from './gate-instrument';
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
  const entered = useRef(false);
  const [full, setFull] = useState(false);
  const onFull = useCallback(() => setFull(true), []);
  const done = steps.filter((step) => step.done).length;
  const progress = ready ? 1 : done / Math.max(1, steps.length);
  const current = steps.find((step) => !step.done)?.label ?? 'Ready';

  const status = ready ? (ask ? 'Ready when you are' : 'Entering') : current;

  const enter = useCallback(
    (withSound: boolean | null) => {
      if (entered.current) return;
      entered.current = true;
      setLeaving(true);
      onEnter(withSound);
    },
    [onEnter],
  );

  useEffect(() => {
    if (ready && ask) primary.current?.focus({ preventScroll: true });
  }, [ready, ask]);

  useEffect(() => {
    if (!ready || ask || !full) return;
    const timer = window.setTimeout(() => enter(null), 350);
    return () => clearTimeout(timer);
  }, [ready, ask, full, enter]);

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
      <GateInstrument
        initials={initials}
        progress={progress}
        ready={ready}
        leaving={leaving}
        onFull={onFull}
      />
      <div className="lab-gate-core">
        <p className="lab-gate-status" aria-live="polite">
          <span key={status} style={{ '--gate-characters': status.length } as CSSProperties}>
            {status}
          </span>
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

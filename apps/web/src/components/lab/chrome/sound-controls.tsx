import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { LabSound } from '../sound';

export function SoundControls({ sound }: { sound: LabSound }) {
  const id = useId();
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const percent = Math.round(sound.volume * 100);

  useEffect(() => {
    if (!open) return;
    slider.current?.focus({ preventScroll: true });
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !group.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div
      className="lab-sound-controls"
      ref={group}
      data-volume-open={open}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button type="button" aria-label="Sound" aria-pressed={sound.enabled} onClick={sound.toggle}>
        <span className="lab-spectrum" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="lab-sound-label">Sound {sound.enabled ? 'on' : 'off'}</span>
      </button>
      <button
        className="lab-volume-trigger"
        type="button"
        ref={trigger}
        aria-controls={id}
        aria-expanded={open}
        aria-label="Volume"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
          <path
            d="M13 7.2a4 4 0 0 1 0 5.6M15.4 5a7.2 7.2 0 0 1 0 10"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div className="lab-volume-panel" id={id}>
        <input
          ref={slider}
          type="range"
          min={0}
          max={100}
          value={percent}
          aria-label="Volume"
          aria-valuetext={`${percent}%`}
          style={{ '--lab-volume': `${percent}%` } as CSSProperties}
          onChange={(event) => sound.setVolume(event.currentTarget.valueAsNumber / 100)}
        />
        <span aria-hidden="true">{percent}%</span>
      </div>
    </div>
  );
}

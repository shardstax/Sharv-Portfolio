import { useEffect, useRef, type CSSProperties } from 'react';
import type { LabSettings } from '@/server/validation';

const flag = 'lab-boot-seen';
export function shouldBoot(mode: LabSettings['bootMode']) {
  if (mode !== 'first-visit') return mode === 'every-visit';
  for (const key of ['sessionStorage', 'localStorage'] as const) {
    try {
      if (window[key].getItem(flag)) return false;
    } catch {}
  }
  return true;
}

export function BootScreen({ initials, onFinish }: { initials: string; onFinish: () => void }) {
  const overlay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    overlay.current?.focus({ preventScroll: true });
    const finish = (e?: KeyboardEvent) => {
      e?.preventDefault();
      onFinish();
    };
    const timer = window.setTimeout(finish, 2050);
    window.addEventListener('keydown', finish);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', finish);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [onFinish]);
  return (
    <button
      type="button"
      ref={overlay}
      className="lab-boot"
      data-lenis-prevent
      onClick={onFinish}
      aria-label="Skip Lab introduction"
    >
      <span className="lab-boot-grid" aria-hidden="true">
        {Array.from({ length: 45 }, (_, i) => (
          <i
            key={i}
            style={
              {
                '--x': `${Math.sin(i * 13.1) * 145}px`,
                '--y': `${Math.cos(i * 4.7) * 100}px`,
                '--delay': `${(i % 7) * 28}ms`,
              } as CSSProperties
            }
          />
        ))}
      </span>
      <span className="lab-boot-line" aria-hidden="true">
        {initials.toLowerCase()}.lab — initialising… ok
      </span>
      <small>Click or press a key to skip</small>
    </button>
  );
}

export function rememberBoot() {
  for (const key of ['sessionStorage', 'localStorage'] as const) {
    try {
      window[key].setItem(flag, '1');
    } catch {}
  }
}

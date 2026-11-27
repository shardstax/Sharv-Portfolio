'use client';

import { useEffect, useSyncExternalStore } from 'react';

const key = 'portfolio-quiet-motion';
const change = 'portfolio-motion-change';

function subscribe(callback: () => void) {
  window.addEventListener(change, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(change, callback);
    window.removeEventListener('storage', callback);
  };
}

function getQuietMode() {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return document.documentElement.dataset.quietMotion === 'true';
  }
}

export function QuietMotion() {
  const quiet = useSyncExternalStore(subscribe, getQuietMode, () => false);
  useEffect(() => {
    document.documentElement.dataset.quietMotion = String(getQuietMode());
  }, [quiet]);

  return (
    <button
      type="button"
      className="portfolio-quiet"
      aria-pressed={quiet}
      onClick={() => {
        const next = String(!quiet);
        document.documentElement.dataset.quietMotion = next;
        try {
          localStorage.setItem(key, next);
        } catch {
          /* Keep the preference for this page. */
        }
        window.dispatchEvent(new Event(change));
      }}
    >
      <span aria-hidden="true">{quiet ? '◌' : '◉'}</span> {quiet ? 'Motion reduced' : 'Reduce motion'}
    </button>
  );
}

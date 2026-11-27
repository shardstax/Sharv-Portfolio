'use client';

import { useEffect, useSyncExternalStore } from 'react';

const KEY = 'pf-theme';
type Theme = 'light' | 'dark';

/** Runs before paint (inlined in <head>) so the saved or system theme never flashes. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}try{if(location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&localStorage.getItem('portfolio-quiet-motion')!=='true'){var d=document.documentElement;d.dataset.intro='wait';setTimeout(function(){if(d.dataset.intro==='wait'){d.dataset.intro='play';setTimeout(function(){d.dataset.intro='done'},3400)}},4000)}}catch(e){}})()`;

const systemTheme = (): Theme => (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

/**
 * The site follows the device's light/dark setting. Picking the other theme is remembered;
 * picking the one that matches the device forgets the choice, so the site follows the device again.
 */
export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    if (theme === systemTheme()) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    /* storage unavailable: keep for this page */
  }
  window.dispatchEvent(new Event('pf:theme'));
}

const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const subscribe = (callback: () => void) => {
  window.addEventListener('pf:theme', callback);
  return () => window.removeEventListener('pf:theme', callback);
};

export function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'),
    () => 'dark',
  );
  const next: Theme = theme === 'light' ? 'dark' : 'light';
  // Follow the device live (e.g. Windows switching to dark in the evening) unless a choice was made.
  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: light)');
    const follow = () => {
      if (saved() === 'light' || saved() === 'dark') return;
      document.documentElement.dataset.theme = query.matches ? 'light' : 'dark';
      window.dispatchEvent(new Event('pf:theme'));
    };
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, []);
  return (
    <button
      type="button"
      className="pf-theme"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {theme === 'light' ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}

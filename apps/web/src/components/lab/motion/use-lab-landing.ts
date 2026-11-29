import { useLayoutEffect } from 'react';

/** Puts the page back at the name, dropping any link to a later section. */
export function toTop() {
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

/**
 * The Lab is a story told from the start: every visit, reload or return through the back button
 * lands on the name, never wherever the browser last left the page.
 */
export function useLabLanding() {
  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    toTop();
    const revived = (event: PageTransitionEvent) => {
      if (event.persisted) toTop();
    };
    window.addEventListener('pageshow', revived);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('pageshow', revived);
    };
  }, []);
}

'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Cookie-free visit counting: one small beacon per page view and per click on an outside link. Nothing is stored in the browser. */
function send(body: Record<string, string>) {
  try {
    const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
    if (!navigator.sendBeacon?.('/api/v1/public/track', blob)) {
      void fetch('/api/v1/public/track', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    /* analytics must never break the page */
  }
}

const optedOut = () =>
  navigator.doNotTrack === '1' ||
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export function Analytics() {
  const pathname = usePathname();
  const first = useRef(true);
  const sentFor = useRef<string | null>(null);

  useEffect(() => {
    // Strict Mode (development) runs effects twice on mount; count each path once.
    if (optedOut() || sentFor.current === pathname) return;
    sentFor.current = pathname;
    send({ kind: 'pageview', path: pathname, referrer: first.current ? document.referrer : '' });
    first.current = false;
  }, [pathname]);

  useEffect(() => {
    if (optedOut()) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const url = new URL(link.href, location.href);
      if (url.protocol === 'mailto:' || (url.origin !== location.origin && /^https?:$/.test(url.protocol)))
        send({ kind: 'outbound', target: url.href, path: location.pathname });
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  return null;
}

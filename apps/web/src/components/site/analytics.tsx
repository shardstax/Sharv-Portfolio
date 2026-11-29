'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { sendBeacon, trackingRefused } from '@/lib/beacon';

/** Cookie-free visit counting: one small beacon per page view and per click on an outside link. Nothing is stored in the browser. */
export function Analytics() {
  const pathname = usePathname();
  const first = useRef(true);
  const sentFor = useRef<string | null>(null);

  useEffect(() => {
    // Strict Mode (development) runs effects twice on mount; count each path once.
    if (trackingRefused() || sentFor.current === pathname) return;
    sentFor.current = pathname;
    sendBeacon({ kind: 'pageview', path: pathname, referrer: first.current ? document.referrer : '' });
    first.current = false;
  }, [pathname]);

  useEffect(() => {
    if (trackingRefused()) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const url = new URL(link.href, location.href);
      if (url.protocol === 'mailto:' || (url.origin !== location.origin && /^https?:$/.test(url.protocol)))
        sendBeacon({ kind: 'outbound', target: url.href, path: location.pathname });
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  return null;
}

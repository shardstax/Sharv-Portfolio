/** Sends one small analytics beacon. It never throws: analytics must never break a page. */
export function sendBeacon(body: Record<string, string>) {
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

/** Visitors who ask not to be tracked are not. */
export const trackingRefused = () =>
  navigator.doNotTrack === '1' ||
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

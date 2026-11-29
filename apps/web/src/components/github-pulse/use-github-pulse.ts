'use client';

import { useEffect, useRef, useState } from 'react';
import type { GitHubPulsePlace, GitHubPulseSummary } from '@/server/github-pulse-core';

type Pulse = GitHubPulseSummary & { fetchedAt: number };

async function fetchPulse(place: GitHubPulsePlace): Promise<Pulse | null> {
  try {
    const response = await fetch(`/api/v1/public/github-pulse?place=${place}`);
    if (!response.ok) return null;
    const data = (await response.json()) as GitHubPulseSummary | { enabled: false };
    return data.enabled === true ? { ...data, fetchedAt: Date.now() } : null;
  } catch {
    return null;
  }
}

export function useGitHubPulse(place: GitHubPulsePlace) {
  const request = useRef<{ place: GitHubPulsePlace; promise: Promise<Pulse | null> } | null>(null);
  const [result, setResult] = useState<{ place: GitHubPulsePlace; pulse: Pulse | null } | null>(null);

  useEffect(() => {
    let active = true;
    if (request.current?.place !== place) request.current = { place, promise: fetchPulse(place) };
    void request.current.promise.then((pulse) => {
      if (active) setResult({ place, pulse });
    });
    return () => {
      active = false;
    };
  }, [place]);

  return result?.place === place ? result.pulse : null;
}

const relativeTime = new Intl.RelativeTimeFormat('en');
const timeUnits = [
  { unit: 'day', short: 'd', minutes: 1440 },
  { unit: 'hour', short: 'h', minutes: 60 },
  { unit: 'minute', short: 'm', minutes: 1 },
] as const;

export function pushTime(at: string, now: number, compact = false) {
  const minutesAgo = Math.floor((now - Date.parse(at)) / 60_000);
  for (const { unit, short, minutes } of timeUnits) {
    if (minutesAgo < minutes) continue;
    const count = Math.floor(minutesAgo / minutes);
    return compact ? `${count}${short} ago` : relativeTime.format(-count, unit);
  }
  return 'just now';
}

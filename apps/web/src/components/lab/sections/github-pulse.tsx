'use client';

import type { CSSProperties } from 'react';
import { pushTime, useGitHubPulse } from '@/components/github-pulse/use-github-pulse';

export function LabGitHubPulse() {
  const pulse = useGitHubPulse('lab');
  if (!pulse) return null;
  const { days, pushes, latest, fetchedAt } = pulse;

  return (
    <div className="lab-github-pulse" data-github-pulse>
      <div className="lab-github-pulse-head">
        <span className="lab-github-pulse-live" aria-label="Live GitHub activity">
          Live
        </span>
        <div
          className="lab-github-pulse-days"
          role="img"
          aria-label="Daily GitHub activity over 30 days, with today on the right"
        >
          {days.map((count, index) => (
            <span
              key={index}
              data-active={count > 0 || undefined}
              style={{ '--strength': Math.min(count, 4) / 4 } as CSSProperties}
            />
          ))}
        </div>
        <span>
          {pushes} {pushes === 1 ? 'push' : 'pushes'} in 30 days
        </span>
      </div>
      {latest && (
        <div className="lab-github-pulse-latest">
          <span>Latest:</span> <a href={latest.url}>{latest.repo}</a>
          {latest.message && ` — ${latest.message}`} ·{' '}
          <time dateTime={latest.at} aria-label={pushTime(latest.at, fetchedAt)}>
            {pushTime(latest.at, fetchedAt, true)}
          </time>
        </div>
      )}
    </div>
  );
}

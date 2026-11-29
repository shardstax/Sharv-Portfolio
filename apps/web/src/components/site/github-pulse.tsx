'use client';

import type { CSSProperties } from 'react';
import { pushTime, useGitHubPulse } from '@/components/github-pulse/use-github-pulse';
import '@/app/(site)/github-pulse.css';

export function GitHubPulse() {
  const pulse = useGitHubPulse('site');
  if (!pulse) return null;
  const { days, pushes, latest, fetchedAt } = pulse;

  return (
    <div className="pf-github-pulse" data-github-pulse>
      <div className="pf-github-pulse-head">
        <span className="pf-github-pulse-label">GitHub</span>
        <div
          className="pf-github-pulse-days"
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
          {pushes} {pushes === 1 ? 'push' : 'pushes'} in the last 30 days
        </span>
      </div>
      {latest && (
        <div className="pf-github-pulse-latest">
          Latest push · <a href={latest.url}>{latest.repo}</a>
          {latest.message && ` — ${latest.message}`} ·{' '}
          <time dateTime={latest.at}>{pushTime(latest.at, fetchedAt)}</time>
        </div>
      )}
    </div>
  );
}

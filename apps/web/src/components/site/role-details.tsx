'use client';

import { useId, useState } from 'react';

const VISIBLE = 3;

/** A role's key contributions, with everything else (more points, longer details) behind "Show more". */
export function RoleDetails({ achievements, details }: { achievements: string[]; details?: string | null }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const extra = achievements.slice(VISIBLE);
  const paragraphs = (details ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const hasMore = extra.length > 0 || paragraphs.length > 0;

  return (
    <>
      {!!achievements.length && (
        <ul className="pf-role-points">
          {achievements.slice(0, VISIBLE).map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
      {hasMore && (
        <>
          <div className="pf-role-more" id={id} data-open={open} aria-hidden={!open}>
            <div>
              {!!extra.length && (
                <ul className="pf-role-points">
                  {extra.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
              {paragraphs.map((paragraph, i) => (
                <p key={i} className="pf-role-detail">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="pf-role-toggle"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            {open
              ? 'Show less'
              : `Show more${extra.length ? ` (${extra.length} more ${extra.length === 1 ? 'point' : 'points'})` : ''}`}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </>
      )}
    </>
  );
}

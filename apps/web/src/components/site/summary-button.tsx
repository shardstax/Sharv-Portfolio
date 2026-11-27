'use client';

import { openSummary } from './summary-view';

export function SummaryButton() {
  return (
    <button type="button" className="pf-btn" onClick={openSummary}>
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
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      30-second view
    </button>
  );
}

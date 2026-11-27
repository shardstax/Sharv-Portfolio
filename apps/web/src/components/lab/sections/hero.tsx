import type { LabSettings } from '@/server/validation';

export function Hero({
  name,
  role,
  copy,
  hasNext,
}: {
  name: string;
  role: string;
  copy: LabSettings['copy'];
  hasNext: boolean;
}) {
  return (
    <div className="lab-stage lab-hero-stage">
      <h1 className="lab-name">{name.toUpperCase()}</h1>
      <div className="lab-hero-copy">
        <p className="lab-label">{copy.heroKicker || role}</p>
        {copy.heroTagline && <p className="lab-tagline">{copy.heroTagline}</p>}
      </div>
      {hasNext && copy.scrollHint && (
        <div className="lab-scroll">
          <i aria-hidden="true" />
          {copy.scrollHint}
        </div>
      )}
    </div>
  );
}

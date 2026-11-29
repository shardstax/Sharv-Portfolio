import type { Drift } from '../story/use-drift';

/** Plays the story by itself, or pauses it. */
export function DriftControl({ drift }: { drift: Drift }) {
  const label = drift.playing ? 'Pause the story' : 'Play the story';
  return (
    <button
      type="button"
      className="lab-drift"
      data-lab-drift
      data-playing={drift.playing}
      aria-label={label}
      onClick={drift.toggle}
    >
      <span className="lab-drift-icon" aria-hidden="true" />
      <span className="lab-drift-label">{drift.playing ? 'Pause' : 'Play the story'}</span>
    </button>
  );
}

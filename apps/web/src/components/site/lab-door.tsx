import Link from 'next/link';

/**
 * The way into the Lab from the homepage: a small dark portal, always night-coloured like the Lab
 * itself, with a living orb and a plain promise of what waits inside.
 */
export function LabDoor() {
  return (
    <Link href="/lab" className="pf-lab-door" prefetch={false}>
      <span className="pf-lab-orb" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="pf-lab-door-text">
        <span className="pf-lab-door-kicker">The Lab</span>
        <strong>Step inside the Lab</strong>
        <span className="pf-lab-door-sub">
          An interactive 3D journey through my work · about 2 minutes · best with sound
        </span>
      </span>
      <span className="pf-lab-door-arrow" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

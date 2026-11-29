import Link from 'next/link';
import type { LabSection, LabStore } from '../lab-store';
import { LabChapter } from '../motion/chapter-motion';
import type { LabSound } from '../sound';
import type { Drift } from '../story/use-drift';
import { DriftControl } from './drift-control';
import { SoundControls } from './sound-controls';

export function LabChrome({
  initials,
  chapters,
  active,
  store,
  sound,
  drift,
  motion,
}: {
  initials: string;
  chapters: LabSection[];
  active?: string;
  store: LabStore;
  sound: LabSound;
  drift: Drift;
  motion: boolean;
}) {
  const index = chapters.findIndex((chapter) => chapter.key === active);
  return (
    <>
      <a className="lab-skip" href="#lab-content">
        Skip to content
      </a>
      <header className="lab-bar">
        <div className="lab-brand">
          <b>{initials}</b>
          <span>/ lab</span>
        </div>
        <div className="lab-actions">
          <DriftControl drift={drift} />
          <SoundControls sound={sound} />
          <Link href="/" className="lab-return">
            ← Main site
          </Link>
        </div>
      </header>
      <nav className="lab-rail" aria-label="Chapters">
        {chapters.map(({ key, title }) => (
          <a
            key={key}
            href={`#lab-${key}`}
            aria-label={title}
            aria-current={active === key ? 'location' : undefined}
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !store.navigate) return;
              e.preventDefault();
              store.navigate(key);
              document.getElementById(`lab-${key}`)?.focus({ preventScroll: true });
            }}
          >
            <span>{title}</span>
          </a>
        ))}
      </nav>
      <LabChapter active={active} index={index} title={chapters[index]?.title} motion={motion} />
    </>
  );
}

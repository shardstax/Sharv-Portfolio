import Link from 'next/link';
import type { LabSection, LabStore, SectionKey } from '../lab-store';
import { LabChapter } from '../motion/chapter-motion';
import type { LabSound } from '../sound';
import { SoundControls } from './sound-controls';

export function LabChrome({
  initials,
  sections,
  active,
  store,
  sound,
  motion,
}: {
  initials: string;
  sections: LabSection[];
  active?: SectionKey;
  store: LabStore;
  sound: LabSound;
  motion: boolean;
}) {
  const index = sections.findIndex((section) => section.key === active);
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
          <SoundControls sound={sound} />
          <Link href="/" className="lab-return">
            ← Main site
          </Link>
        </div>
      </header>
      <nav className="lab-rail" aria-label="Lab sections">
        {sections.map(({ key, title }) => (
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
      <LabChapter active={active} index={index} title={sections[index]?.title} motion={motion} />
    </>
  );
}

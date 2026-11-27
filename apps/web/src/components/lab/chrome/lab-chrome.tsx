import Link from 'next/link';
import type { LabSection, LabStore, SectionKey } from '../lab-store';
import { useLabSound } from '../sound';

export function LabChrome({
  initials,
  sections,
  active,
  store,
  soundDefault,
}: {
  initials: string;
  sections: LabSection[];
  active?: SectionKey;
  store: LabStore;
  soundDefault: boolean;
}) {
  const sound = useLabSound(soundDefault);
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
          <button type="button" aria-label="Sound" aria-pressed={sound.enabled} onClick={sound.toggle}>
            <span className="lab-spectrum" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="lab-sound-label">Sound {sound.enabled ? 'on' : 'off'}</span>
          </button>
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
      {index >= 0 && (
        <div className="lab-index">
          <b>{String(index + 1).padStart(2, '0')}</b>
          <i aria-hidden="true">—</i>
          {sections[index].title}
        </div>
      )}
    </>
  );
}

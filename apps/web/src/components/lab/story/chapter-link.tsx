import type { ChapterLink as Link, DrawerKind } from './chapters';

export type OpenDrawer = (drawer: DrawerKind, label: string, trigger: HTMLElement) => void;

export function ChapterLink({ link, onOpen }: { link: Link; onOpen: OpenDrawer }) {
  if (link.type === 'url')
    return (
      <a className="lab-chapter-link" href={link.url} target="_blank" rel="noreferrer" data-reveal>
        {link.label} <span aria-hidden="true">↗</span>
      </a>
    );
  return (
    <button
      type="button"
      className="lab-chapter-link"
      aria-haspopup="dialog"
      data-lab-drawer-open={link.drawer}
      data-reveal
      onClick={(event) => onOpen(link.drawer, link.label, event.currentTarget)}
    >
      {link.label} <span aria-hidden="true">→</span>
    </button>
  );
}

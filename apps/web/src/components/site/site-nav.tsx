'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { openPalette } from './command-palette';
import { ThemeToggle } from './theme-toggle';
import { AskButton } from './ask-box';

const subscribeNoop = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

type Item = [label: string, target: string];

/** Sticky top bar: glass on scroll, active-section indicator, reading progress. */
export function SiteNav({
  items,
  initials,
  resumeUrl,
  ask = false,
}: {
  items: Item[];
  initials: string;
  resumeUrl?: string | null;
  ask?: boolean;
}) {
  const pathname = usePathname();
  const onHome = pathname === '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('');
  const progress = useRef<HTMLSpanElement>(null);
  const mac = useSyncExternalStore(subscribeNoop, isMac, () => false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (progress.current) progress.current.style.transform = `scaleX(${ratio})`;
      setScrolled(window.scrollY > 12);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!onHome) return;
    const sections = items
      .map(([, id]) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (!sections.length) return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        // The section nearest the top of the reading area wins.
        const current = sections.find((section) => (visible.get(section.id) ?? 0) > 0);
        setActive(current?.id ?? '');
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: [0, 0.01, 1] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [items, onHome]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  const href = (target: string) => (target.startsWith('/') ? target : (onHome ? '#' : '/#') + target);

  return (
    <header className={'pf-nav' + (scrolled ? ' is-scrolled' : '') + (open ? ' is-open' : '')}>
      <a className="pf-skip" href="#main-content">
        Skip to content
      </a>
      <nav className="pf-shell pf-nav-bar" aria-label="Main navigation">
        <Link href="/" className="pf-logo" onClick={() => setOpen(false)} aria-label="Home">
          <span className="pf-logo-mark">{initials}</span>
        </Link>
        <div id="pf-nav-links" className="pf-nav-links">
          {items.map(([label, target]) => {
            const props = {
              onClick: () => setOpen(false),
              className: active === target ? 'is-active' : undefined,
              'aria-current': active === target ? ('true' as const) : undefined,
            };
            // Same-page anchors are plain links so smooth scrolling handles them.
            return onHome && !target.startsWith('/') ? (
              <a key={target} href={href(target)} {...props}>
                {label}
              </a>
            ) : (
              <Link key={target} href={href(target)} {...props}>
                {label}
              </Link>
            );
          })}
          {resumeUrl && (
            <a className="pf-nav-cta" href={resumeUrl} target="_blank" rel="noreferrer">
              Resume
            </a>
          )}
        </div>
        <div className="pf-nav-tools">
          {ask && <AskButton />}
          <button
            type="button"
            className="pf-kbd-btn"
            onClick={() => {
              setOpen(false);
              openPalette();
            }}
            aria-label="Open command menu"
          >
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
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <kbd>{mac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <ThemeToggle />
        </div>
        <button
          type="button"
          className="pf-menu"
          aria-expanded={open}
          aria-controls="pf-nav-links"
          onClick={() => setOpen(!open)}
        >
          <span className="pf-sr">{open ? 'Close menu' : 'Open menu'}</span>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </button>
      </nav>
      <span className="pf-progress" ref={progress} aria-hidden="true" />
    </header>
  );
}

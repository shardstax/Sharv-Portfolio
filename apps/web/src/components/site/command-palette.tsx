'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { openSummary } from './summary-view';
import { setTheme } from './theme-toggle';

export type PaletteItem = {
  group: string;
  label: string;
  hint?: string;
  href?: string;
  external?: boolean;
  action?: 'copy-email' | 'summary' | 'ask' | 'theme';
};

export const openPalette = () => window.dispatchEvent(new Event('pf:palette'));

/** ⌘K / Ctrl+K jump menu for sections, projects, links and quick actions. */
export function CommandPalette({ items, email }: { items: PaletteItem[]; email: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [toast, setToast] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuery('');
        setCursor(0);
        setOpen((o) => !o);
      }
    };
    const show = () => {
      setQuery('');
      setCursor(0);
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pf:palette', show);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pf:palette', show);
    };
  }, []);

  useEffect(() => {
    if (open) {
      restore.current = document.activeElement as HTMLElement | null;
      requestAnimationFrame(() => input.current?.focus());
    } else restore.current?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 1600);
    return () => clearTimeout(timer);
  }, [toast]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items
      .map((item) => {
        const text = (item.label + ' ' + (item.hint ?? '') + ' ' + item.group).toLowerCase();
        const score = text.startsWith(q)
          ? 3
          : item.label.toLowerCase().includes(q)
            ? 2
            : q.split(/\s+/).every((w) => text.includes(w))
              ? 1
              : 0;
        return { item, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.item);
  }, [items, query]);

  const run = async (item: PaletteItem) => {
    setOpen(false);
    if (item.action === 'copy-email') {
      try {
        await navigator.clipboard.writeText(email);
        setToast('Email copied');
      } catch {
        window.location.assign('mailto:' + email);
      }
    } else if (item.action === 'summary') openSummary();
    else if (item.action === 'ask') window.dispatchEvent(new Event('pf:ask'));
    else if (item.action === 'theme')
      setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
    else if (item.href && item.external) window.open(item.href, '_blank', 'noopener');
    else if (item.href) router.push(item.href);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setCursor((c) => Math.min(results.length - 1, c + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (event.key === 'Enter' && results[cursor]) {
      event.preventDefault();
      void run(results[cursor]);
    }
  };

  return (
    <>
      {toast && (
        <p className="pf-toast" role="status">
          {toast}
        </p>
      )}
      {open && (
        <div
          className="pf-palette-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            className="pf-palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command menu"
            onKeyDown={onKeyDown}
          >
            <input
              ref={input}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
              }}
              placeholder="Jump to a project, section or action…"
              aria-label="Search commands"
              role="combobox"
              aria-expanded="true"
              aria-controls="pf-palette-list"
              aria-activedescendant={results[cursor] ? 'pf-cmd-' + cursor : undefined}
            />
            <ul id="pf-palette-list" role="listbox">
              {results.map((item, i) => {
                const heading = i === 0 || results[i - 1].group !== item.group ? item.group : null;
                return (
                  <li key={item.group + item.label} role="presentation">
                    {heading && (
                      <p className="pf-palette-group" role="presentation">
                        {heading}
                      </p>
                    )}
                    <div
                      id={'pf-cmd-' + i}
                      role="option"
                      aria-selected={i === cursor}
                      className="pf-palette-item"
                      onMouseMove={() => setCursor(i)}
                      onClick={() => void run(item)}
                    >
                      <span>{item.label}</span>
                      {item.hint && <small>{item.hint}</small>}
                    </div>
                  </li>
                );
              })}
              {!results.length && (
                <li className="pf-palette-empty">No matches. Try a project name or “email”.</li>
              )}
            </ul>
            <p className="pf-palette-foot">
              <kbd>↑</kbd>
              <kbd>↓</kbd> move <kbd>↵</kbd> open <kbd>esc</kbd> close
            </p>
          </div>
        </div>
      )}
    </>
  );
}

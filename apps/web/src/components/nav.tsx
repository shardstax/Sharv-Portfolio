'use client';
import { useState } from 'react';
import Link from 'next/link';
const links = [
  ['Work', 'work'],
  ['Experience', 'experience'],
  ['Constellation', 'constellation'],
  ['Skills', 'skills'],
  ['About', 'about'],
  ['Contact', 'contact'],
];
export function Nav({ items, initials = 'Portfolio' }: { items?: [string, string][]; initials?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <header
      className="header"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <nav className="container nav" aria-label="Main navigation">
        <Link href="/" className="logo" onClick={() => setOpen(false)}>
          {initials}
          <span>.</span>
        </Link>
        <button
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'} <span>{open ? '×' : '☰'}</span>
        </button>
        <div id="nav-links" className={'nav-links ' + (open ? 'open' : '')}>
          {(items ?? links).map(([label, id]) => (
            <Link key={id} href={id.startsWith('/') ? id : '/#' + id} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}

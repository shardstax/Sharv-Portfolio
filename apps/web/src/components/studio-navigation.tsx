'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { mutate } from '@/lib/studio-api';

const groups = [
  {
    label: 'Content',
    items: [
      { href: '/studio', label: 'Profile' },
      { href: '/studio/projects', label: 'Projects' },
      { href: '/studio/sections', label: 'Sections' },
      { href: '/studio/skills', label: 'Skills' },
      { href: '/studio/media', label: 'Media' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { href: '/studio/analytics', label: 'Analytics' },
      { href: '/studio/messages', label: 'Messages' },
    ],
  },
  {
    label: 'Site',
    items: [
      { href: '/studio/settings', label: 'Settings' },
      { href: '/studio/lab', label: 'Lab' },
      { href: '/studio/activity', label: 'Activity log' },
    ],
  },
];

export function StudioNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (pathname === '/studio/login') return;
    const load = () =>
      fetch('/api/v1/admin/messages/unread', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { unread: 0 }))
        .then((d) => setUnread(d.unread ?? 0))
        .catch(() => {});
    load();
    window.addEventListener('studio:messages', load);
    return () => window.removeEventListener('studio:messages', load);
  }, [pathname]);

  if (pathname === '/studio/login') return null;

  async function signOut() {
    try {
      await mutate('/api/v1/auth/logout', 'POST');
    } finally {
      router.replace('/studio/login');
    }
  }

  return (
    <aside className="studio-nav">
      <Link href="/studio" className="studio-brand">
        <span className="studio-brand-mark" aria-hidden="true">
          S
        </span>
        Studio
      </Link>
      {groups.map((group) => (
        <div key={group.label}>
          <p className="studio-nav-label">{group.label}</p>
          <nav aria-label={group.label}>
            {group.items.map((item) => {
              const active =
                item.href === '/studio' ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'active' : ''}
                >
                  {item.label}
                  {item.href === '/studio/messages' && unread > 0 && (
                    <span className="studio-badge" aria-label={`${unread} unread`}>
                      {unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      ))}
      <div className="studio-nav-foot">
        <Link href="/" target="_blank" rel="noreferrer">
          View site <span aria-hidden="true">↗</span>
        </Link>
        <button type="button" onClick={signOut}>
          Sign out
        </button>
      </div>
    </aside>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/studio', label: 'Profile', mark: '01' },
  { href: '/studio/projects', label: 'Projects', mark: '02' },
  { href: '/studio/sections', label: 'Content', mark: '03' },
  { href: '/studio/media', label: 'Media', mark: '04' },
  { href: '/studio/settings', label: 'Settings', mark: '05' },
  { href: '/studio/activity', label: 'Activity', mark: '06' },
];

export function StudioNavigation() {
  const pathname = usePathname();
  if (pathname === '/studio/login') return null;

  return (
    <aside className="studio-nav">
      <Link href="/studio" className="studio-brand"><span>SD<span>.</span></span><small>PORTFOLIO STUDIO</small></Link>
      <p className="studio-nav-label">WORKSPACE</p>
      <nav aria-label="Studio navigation">
        {items.map((item) => {
          const active = item.href === '/studio' ? pathname === item.href : pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={active ? 'active' : ''}>
            <span>{item.mark}</span>{item.label}
          </Link>;
        })}
      </nav>
      <Link className="studio-view-site" href="/" target="_blank" rel="noreferrer">View portfolio <span aria-hidden="true">↗</span></Link>
    </aside>
  );
}

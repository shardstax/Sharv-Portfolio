import { connection } from 'next/server';
import { getPublicPortfolioData } from '@/lib/content';
import { monogram } from '@/lib/navigation';

export const contentType = 'image/svg+xml';

const escape = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Browser-tab icon: the owner's initials on a dark tile, tinted with the site accent from Studio. */
export default async function Icon() {
  await connection();
  const data = await getPublicPortfolioData();
  const initials = escape(monogram(data?.profile.name || '') || 'P');
  const configured = data?.config.theme?.accent ?? '';
  const accent = /^#[0-9a-f]{3,8}$/i.test(configured) ? configured : '#a78bfa';
  const size = initials.length > 1 ? 29 : 36;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="bg" cx=".25" cy=".15" r="1"><stop offset="0" stop-color="${accent}" stop-opacity=".55"/><stop offset=".6" stop-color="#151126"/><stop offset="1" stop-color="#0c0a17"/></radialGradient>
    <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e4dcff"/></linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity=".15"/></linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect x="1" y="1" width="62" height="62" rx="14" fill="none" stroke="url(#edge)" stroke-width="2"/>
  <text x="32" y="33" text-anchor="middle" dominant-baseline="central" fill="url(#ink)" font-family="Geist, 'Segoe UI', Inter, 'Helvetica Neue', Arial, sans-serif" font-weight="700" font-size="${size}" letter-spacing="-1">${initials}</text>
</svg>`;
  return new Response(svg, {
    headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=300' },
  });
}

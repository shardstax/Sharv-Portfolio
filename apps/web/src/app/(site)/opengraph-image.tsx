import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { connection } from 'next/server';
import { getPublicPortfolioData } from '@/lib/content';

export const alt = 'Portfolio of a backend software engineer';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const hex = (value: string | undefined, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

/** The display face shipped with the Lab; the built-in face stands in if it is missing. */
const displayFont = () =>
  readFile(join(process.cwd(), 'src/app/lab/fonts/space-grotesk-600.ttf')).catch(() => null);

/** The link preview for the main site: the name and role on a quiet engineering grid. */
export default async function Image() {
  await connection();
  const [data, font] = await Promise.all([getPublicPortfolioData(), displayFont()]);
  const name = data?.profile.name || 'Portfolio';
  const role = data?.profile.role || '';
  const tagline = data?.profile.tagline || '';
  const accent = hex(data?.config.theme?.accent, '#b294fa');
  const host = data?.config.canonicalOrigin?.replace(/^https?:\/\//, '').replace(/\/$/, '') || '';
  const nameSize = Math.min(132, Math.floor(1500 / Math.max(8, name.length)));
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 88px',
        color: '#f2f3f8',
        fontFamily: font ? 'Display' : undefined,
        backgroundColor: '#0b0c12',
        backgroundImage: `radial-gradient(circle at 12% 8%, ${accent}55, transparent 48%), linear-gradient(#ffffff0a 1px, transparent 1px), linear-gradient(90deg, #ffffff0a 1px, transparent 1px)`,
        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
      }}
    >
      {role && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 24, color: '#c9cbe0' }}>
          <div style={{ width: 12, height: 12, borderRadius: 12, background: '#34d399' }} />
          {role}
        </div>
      )}
      <div style={{ display: 'flex', marginTop: 24, fontSize: nameSize, lineHeight: 1, letterSpacing: -3 }}>
        {name}
      </div>
      {tagline && (
        <div style={{ display: 'flex', marginTop: 30, maxWidth: 900, fontSize: 40, color: '#d6d8ea' }}>
          {tagline}
        </div>
      )}
      {host && (
        <div style={{ display: 'flex', marginTop: 54, fontSize: 24, letterSpacing: 2, color: accent }}>
          {host}
        </div>
      )}
    </div>,
    { ...size, fonts: font ? [{ name: 'Display', data: font, weight: 600, style: 'normal' }] : [] },
  );
}

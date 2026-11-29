import { ImageResponse } from 'next/og';
import { connection } from 'next/server';
import { getLabData } from '@/lib/content';

export const alt = 'An interactive portrait of the work and the person behind it';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** A small deterministic generator, so the preview is identical every time it is drawn. */
function seeded(seed: number) {
  let state = seed;
  return () => ((state = Math.imul(state ^ (state >>> 15), 2246822507) + 1) >>> 0) / 4294967296;
}

/** Faint stars over the whole card, and dust gathering round the name like the Lab's intro. */
function specks() {
  const random = seeded(17);
  const stars = Array.from({ length: 140 }, () => ({
    x: random() * 1200,
    y: random() * 630,
    size: 1 + random() * 1.6,
    alpha: 0.12 + random() * 0.4,
  }));
  const dust = Array.from({ length: 260 }, () => {
    const spread = (random() + random() + random()) / 3 - 0.5;
    return {
      x: 60 + random() * 1080,
      y: 300 + spread * 260,
      size: 1.2 + random() * 2.4,
      alpha: 0.25 + random() * 0.65,
    };
  });
  return [...stars, ...dust];
}

const hex = (value: string | undefined, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

let display: Promise<ArrayBuffer | null> | null = null;
/**
 * The Lab's display face, fetched once per server. Only the font is requested (no text), and the
 * image falls back to the built-in face if it cannot be reached.
 */
function displayFont() {
  display ??= fetch('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600', {
    signal: AbortSignal.timeout(4000),
  })
    .then((response) => response.text())
    .then((css) => css.match(/src: url\((.+?\.ttf)\)/)?.[1])
    .then((url) =>
      url ? fetch(url, { signal: AbortSignal.timeout(4000) }).then((r) => r.arrayBuffer()) : null,
    )
    .catch(() => null);
  return display;
}

/** The link preview: the name glowing on the Lab's night sky, with dust gathering round it. */
export default async function Image() {
  await connection();
  const [data, font] = await Promise.all([getLabData(), displayFont()]);
  const name = (data?.profile.name || 'The Lab').toUpperCase();
  const line = data?.lab.copy.heroTagline || data?.profile.role || '';
  const accent = hex(data?.lab.accent, '#8b5cf6');
  const secondary = hex(data?.lab.accentSecondary, '#22d3ee');
  // Sized so the whole name sits on one line, as it does in the Lab.
  const nameSize = Math.min(150, Math.floor(1480 / Math.max(6, name.length)));
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 84px',
        color: '#e8ecff',
        fontFamily: font ? 'Display' : undefined,
        backgroundColor: '#05060a',
        backgroundImage: `radial-gradient(circle at 18% 12%, ${accent}55, transparent 46%), radial-gradient(circle at 88% 92%, ${secondary}40, transparent 44%)`,
      }}
    >
      {specks().map((speck, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: speck.x,
            top: speck.y,
            width: speck.size,
            height: speck.size,
            borderRadius: speck.size,
            background: '#e8ecff',
            opacity: speck.alpha,
          }}
        />
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 22, letterSpacing: 6 }}>
        <div style={{ width: 56, height: 2, background: secondary }} />
        THE LAB
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 26,
          fontSize: nameSize,
          lineHeight: 1,
          letterSpacing: -2,
          whiteSpace: 'nowrap',
          color: '#f4f6ff',
          textShadow: `0 0 28px ${secondary}66, 0 0 70px ${accent}55`,
        }}
      >
        {name}
      </div>
      {line && (
        <div style={{ display: 'flex', marginTop: 34, maxWidth: 820, fontSize: 38, color: '#c3c9da' }}>
          {line}
        </div>
      )}
      <div style={{ display: 'flex', marginTop: 48, fontSize: 20, letterSpacing: 4, color: '#8f97ab' }}>
        STEP INSIDE · AN INTERACTIVE PORTRAIT
      </div>
    </div>,
    { ...size, fonts: font ? [{ name: 'Display', data: font, weight: 600, style: 'normal' }] : [] },
  );
}

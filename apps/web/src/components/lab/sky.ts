export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

/** Which sky a visitor sees, from the hour on their own clock. */
export function skyPhase(hour: number): SkyPhase {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'dusk';
  return 'night';
}

/**
 * Each sky keeps the Lab dark: `ground` is the scene's background, `glow` a faint light low on the
 * horizon (dawn and dusk) or high above (night and day). The accents stay the visitor's own.
 */
export const SKIES: Record<SkyPhase, { ground: string; glow: string; height: string }> = {
  night: { ground: '#04060e', glow: '#2c46a8', height: '-12%' },
  dawn: { ground: '#09070f', glow: '#b0577f', height: '112%' },
  day: { ground: '#050a0d', glow: '#2a8c99', height: '-8%' },
  dusk: { ground: '#0c0807', glow: '#c06a2c', height: '112%' },
};

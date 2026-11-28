export type Tier = 'high' | 'medium' | 'low';

export const quality = {
  high: {
    name: 24000,
    portrait: 90000,
    beamDust: 220,
    gridSegments: 120,
    contactFlow: 9000,
    dpr: 2,
    bloom: 0.42,
    chromatic: true,
  },
  medium: {
    name: 17000,
    portrait: 62000,
    beamDust: 150,
    gridSegments: 96,
    contactFlow: 6000,
    dpr: 1.65,
    bloom: 0.32,
    chromatic: true,
  },
  low: {
    name: 9500,
    portrait: 40000,
    beamDust: 72,
    gridSegments: 64,
    contactFlow: 3200,
    dpr: 1.25,
    bloom: 0.2,
    chromatic: false,
  },
} as const;

export function detectTier(): Tier | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl || gl.isContextLost()) return null;
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const cores = navigator.hardwareConcurrency || 4;
    if (memory <= 4 || cores <= 4 || innerWidth < 700 || /swiftshader|llvmpipe|software/i.test(renderer))
      return 'low';
    if (
      matchMedia('(pointer: coarse)').matches ||
      innerWidth < 1100 ||
      cores < 8 ||
      /intel|iris|uhd/i.test(renderer)
    )
      return 'medium';
    return 'high';
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

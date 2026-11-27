import type { LabSettings } from '@/server/validation';
import { clamp } from '../lab-store';
import { luminance, measureForeground } from './portrait-depth';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas sampling unavailable');
  return ctx;
}

export async function sampleName(name: string, family: string, count: number, signal: AbortSignal) {
  const text = name.toUpperCase();
  const font = `700 150px ${family}`;
  await document.fonts.load(font, text);
  await document.fonts.ready;
  signal.throwIfAborted();
  const ctx = surface(1800, 170);
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const inkHeight = Math.max(1, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent);
  const scale = Math.min(1, 1796 / Math.max(1, metrics.width));
  const width = Math.max(1, Math.ceil(metrics.width * scale) + 4);
  const height = Math.ceil(inkHeight * scale) + 4;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  ctx.font = font;
  ctx.scale(scale, scale);
  ctx.fillStyle = 'white';
  ctx.fillText(text, 2 / scale, metrics.actualBoundingBoxAscent + 2 / scale);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const ink: number[] = [];
  for (let i = 0; i < width * height; i++) if (pixels[i * 4 + 3] > 100) ink.push(i);
  if (!ink.length) throw new Error('Name contains no visible glyphs');
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const p = ink[Math.floor(Math.random() * ink.length)];
    positions[i * 3] = ((p % width) + Math.random()) / width - 0.5;
    positions[i * 3 + 1] = (height / 2 - Math.floor(p / width) - Math.random()) / width;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.0015;
  }
  return { positions, aspect: width / height };
}

type Cloud = { positions: Float32Array; colors: Float32Array; aspect: number; photo: boolean };
export function sampleOrb(count: number): Cloud {
  const positions = new Float32Array(count * 3),
    colors = new Float32Array(count * 3);
  const turn = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const r = 0.48 * (0.8 + 0.2 * Math.random());
    const z = Math.sin(turn * i) * ring;
    positions.set([Math.cos(turn * i) * ring * r, y * r, z * r], i * 3);
    const light = 0.19 + 0.5 * Math.pow((z + 1) / 2, 3);
    colors.set([light * 0.82, light * 0.87, light], i * 3);
  }
  return { positions, colors, aspect: 1, photo: false };
}

async function bitmap(id: string, signal: AbortSignal) {
  const response = await fetch(`/api/v1/public/media/${encodeURIComponent(id)}`, { signal });
  if (!response.ok) throw new Error('Portrait media unavailable');
  return createImageBitmap(await response.blob());
}

export async function samplePortrait(
  portrait: LabSettings['portrait'],
  count: number,
  signal: AbortSignal,
): Promise<Cloud> {
  if (!portrait.frontMediaId) return sampleOrb(count);
  const front = await bitmap(portrait.frontMediaId, signal);
  try {
    signal.throwIfAborted();
    const aspect = front.width / front.height;
    const height = Math.max(
      1,
      Math.min(1100, Math.round(1100 / aspect), Math.ceil(Math.sqrt((count * 4) / aspect))),
    );
    const width = Math.max(1, Math.round(height * aspect));
    const ctx = surface(Math.min(width, 1100), height);
    const w = ctx.canvas.width,
      h = ctx.canvas.height;
    ctx.drawImage(front, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    let depth: Uint8ClampedArray | undefined;
    if (portrait.depthMediaId) {
      const map = await bitmap(portrait.depthMediaId, signal).catch(() => null);
      if (map) {
        try {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(map, 0, 0, w, h);
          depth = ctx.getImageData(0, 0, w, h).data;
        } finally {
          map.close();
        }
      }
    }
    signal.throwIfAborted();
    const { foreground, left, right, top, bottom, lo, hi } = measureForeground(pixels, w, depth);
    if (!foreground.length) return sampleOrb(count);
    let depthPixels = depth;
    if (!depth || hi <= lo) {
      const small = surface(Math.max(2, w / 20), Math.max(2, h / 20));
      small.drawImage(front, 0, 0, small.canvas.width, small.canvas.height);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(small.canvas, 0, 0, w, h);
      depthPixels = ctx.getImageData(0, 0, w, h).data;
    }
    const positions = new Float32Array(count * 3),
      colors = new Float32Array(count * 3);
    const span = Math.max(1, bottom - top + 1),
      halfWidth = (right - left + 1) / 2;
    for (let i = 0; i < count; i++) {
      const p = foreground[Math.floor(((i + Math.random()) * foreground.length) / count)];
      const px = p % w,
        py = Math.floor(p / w);
      const x = (px - (left + right) / 2 + Math.random() - 0.5) / span;
      const y = ((top + bottom) / 2 - py + Math.random() - 0.5) / span;
      const radius = Math.hypot((x * span) / halfWidth, y * 2);
      const depthValue = luminance(depthPixels ?? pixels, p * 4);
      const z =
        hi > lo
          ? Math.pow(clamp((depthValue - lo) / (hi - lo)), 0.8)
          : 0.56 * clamp(1 - radius * radius) + (0.44 * depthValue) / 255;
      positions.set([x, y, (z - 0.46) * 0.38], i * 3);
      const light = luminance(pixels, p * 4) / 255;
      const fade = 0.35 + 0.65 * clamp(Math.min(px + 1, w - px, py + 1, h - py) / (span * 0.04));
      const value = Math.pow(light, 0.85) * fade;
      colors.set(
        [
          value * 0.85 + (pixels[p * 4] / 255) * 0.12,
          value * 0.91 + (pixels[p * 4 + 1] / 255) * 0.1,
          value + (pixels[p * 4 + 2] / 255) * 0.08,
        ],
        i * 3,
      );
    }
    return { positions, colors, aspect: (halfWidth * 2) / span, photo: true };
  } finally {
    front.close();
  }
}

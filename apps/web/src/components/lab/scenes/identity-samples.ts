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

type Cloud = {
  positions: Float32Array;
  colors: Float32Array;
  /** The same points as seen in the three-quarter photo, when there is one. */
  turnPositions?: Float32Array;
  turnColors?: Float32Array;
  /** The front photo, softly vignetted, and where it sits in the cloud's units. */
  still?: { image: HTMLCanvasElement; x: number; y: number; width: number; height: number };
  aspect: number;
  photo: boolean;
};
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

/** Draws an image to the sampling grid; `blur` first shrinks it by that factor to smooth it. */
function pixelsOf(image: ImageBitmap, width: number, height: number, blur = 1) {
  const ctx = surface(width, height);
  if (blur > 1) {
    const small = surface(Math.max(2, width / blur), Math.max(2, height / blur));
    small.imageSmoothingQuality = 'high';
    small.drawImage(image, 0, 0, small.canvas.width, small.canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small.canvas, 0, 0, width, height);
  } else ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

/** Photo colour with its contrast kept, so eyes, brows and beard read; dark cloth keeps a glimmer. */
function lit(pixels: Uint8ClampedArray, offset: number, out: Float32Array, at: number) {
  const r = Math.pow(pixels[offset] / 255, 0.85),
    g = Math.pow(pixels[offset + 1] / 255, 0.85),
    b = Math.pow(pixels[offset + 2] / 255, 0.85);
  const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const glow = 0.45 + 0.4 * grey;
  out[at] = 0.025 + (r * 0.8 + grey * 0.2) * glow;
  out[at + 1] = 0.025 + (g * 0.8 + grey * 0.2) * glow * 1.03;
  out[at + 2] = 0.035 + (b * 0.8 + grey * 0.2) * glow * 1.12;
}

/**
 * `count` pixels spread evenly over the subject, in reading order. Two photos sampled this way
 * pair up point by point with their neighbours, so a morph between them moves each point locally.
 */
function spread(subject: number[], count: number) {
  return Array.from(
    { length: count },
    (_, i) => subject[Math.floor(((i + Math.random()) * subject.length) / count)],
  );
}

/** The photo with a soft oval vignette around the subject, so its edges melt into the dark. */
function vignetted(image: ImageBitmap, width: number, height: number, cx: number, cy: number) {
  const ctx = surface(width, height);
  ctx.drawImage(image, 0, 0, width, height);
  ctx.globalCompositeOperation = 'destination-in';
  const radius = Math.max(width, height) * 0.5;
  const fade = ctx.createRadialGradient(cx, cy * 0.85, radius * 0.25, cx, cy * 0.85, radius);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  return ctx.canvas;
}

/** Pixels that belong to the person in a photo on a black backdrop. */
function silhouette(pixels: Uint8ClampedArray) {
  const subject: number[] = [];
  for (let i = 0; i < pixels.length / 4; i++) if (luminance(pixels, i * 4) > 9) subject.push(i);
  return subject;
}

export async function samplePortrait(
  portrait: LabSettings['portrait'],
  count: number,
  signal: AbortSignal,
): Promise<Cloud> {
  if (!portrait.frontMediaId) return sampleOrb(count);
  const optional = (id: string | null) => (id ? bitmap(id, signal).catch(() => null) : null);
  const [front, depthMap, angle] = await Promise.all([
    bitmap(portrait.frontMediaId, signal),
    optional(portrait.depthMediaId),
    optional(portrait.angleMediaId),
  ]);
  try {
    signal.throwIfAborted();
    const aspect = front.width / front.height;
    const h = Math.max(
      1,
      Math.min(1100, Math.round(1100 / aspect), Math.ceil(Math.sqrt((count * 4) / aspect))),
    );
    const w = Math.max(1, Math.min(1100, Math.round(h * aspect)));
    const photo = pixelsOf(front, w, h);
    // A depth map has a black background, so it doubles as a clean matte of the person.
    const matte = depthMap ? pixelsOf(depthMap, w, h) : photo;
    // Only the broad shape is trusted: generated depth maps carry the photo's own shading
    // (dark beard and eyes read as holes), which tears the face apart when it turns.
    const relief = pixelsOf(depthMap ?? front, w, h, 26);
    const turned = angle ? pixelsOf(angle, w, h) : null;
    signal.throwIfAborted();
    const { foreground, left, right, top, bottom, lo, hi } = measureForeground(matte, w, relief);
    if (!foreground.length) return sampleOrb(count);
    const positions = new Float32Array(count * 3),
      colors = new Float32Array(count * 3),
      turnPositions = new Float32Array(count * 3),
      turnColors = new Float32Array(count * 3);
    const span = Math.max(1, bottom - top + 1),
      halfWidth = (right - left + 1) / 2,
      centre = (left + right) / 2,
      middle = (top + bottom) / 2;
    // A soft head-and-shoulders volume, nudged by the smoothed relief.
    const depthAt = (p: number) => {
      const across = ((p % w) - centre) / halfWidth;
      const head = clamp(1 - across * across * 0.8);
      const shape = hi > lo ? Math.pow(clamp((luminance(relief, p * 4) - lo) / (hi - lo)), 0.9) : head;
      return (0.55 * shape + 0.45 * head - 0.5) * 0.16;
    };
    const place = (p: number, out: Float32Array, at: number) => {
      const px = p % w,
        py = Math.floor(p / w);
      out[at] = (px - centre + Math.random() - 0.5) / span;
      out[at + 1] = (middle - py + Math.random() - 0.5) / span;
      out[at + 2] = depthAt(p);
      return clamp(Math.min(px + 1, w - px, py + 1, h - py) / (span * 0.04));
    };
    const frontPoints = spread(foreground, count);
    const turnSubject = turned ? silhouette(turned) : [];
    const sidePoints = turnSubject.length ? spread(turnSubject, count) : frontPoints;
    for (let i = 0; i < count; i++) {
      const edge = place(frontPoints[i], positions, i * 3);
      lit(photo, frontPoints[i] * 4, colors, i * 3);
      const turnEdge = place(sidePoints[i], turnPositions, i * 3);
      lit(turned && turnSubject.length ? turned : photo, sidePoints[i] * 4, turnColors, i * 3);
      for (let c = 0; c < 3; c++) {
        colors[i * 3 + c] *= 0.35 + 0.65 * edge;
        turnColors[i * 3 + c] *= 0.35 + 0.65 * turnEdge;
      }
    }
    const still = vignetted(front, w, h, centre, middle);
    return {
      positions,
      colors,
      turnPositions,
      turnColors,
      still: {
        image: still,
        x: (w / 2 - centre) / span,
        y: (middle - h / 2) / span,
        width: w / span,
        height: h / span,
      },
      aspect: (halfWidth * 2) / span,
      photo: true,
    };
  } finally {
    front.close();
    depthMap?.close();
    angle?.close();
  }
}

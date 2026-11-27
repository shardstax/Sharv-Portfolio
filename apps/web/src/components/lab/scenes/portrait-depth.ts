export const luminance = (pixels: Uint8ClampedArray, offset: number) =>
  0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];

function percentile(histogram: Uint32Array, rank: number) {
  let total = 0;
  for (let value = 0; value < histogram.length; value++) {
    total += histogram[value];
    if (total >= rank) return value;
  }
  return 255;
}

export function measureForeground(pixels: Uint8ClampedArray, width: number, depth?: Uint8ClampedArray) {
  const foreground: number[] = [];
  const histogram = new Uint32Array(256);
  let left = width,
    right = 0,
    top = pixels.length / (4 * width),
    bottom = 0;
  for (let i = 0; i < pixels.length / 4; i++) {
    if (pixels[i * 4 + 3] < 80 || luminance(pixels, i * 4) < 15) continue;
    foreground.push(i);
    const x = i % width,
      y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    if (depth) histogram[Math.round(luminance(depth, i * 4))]++;
  }
  const lo = percentile(histogram, foreground.length * 0.05);
  const hi = percentile(histogram, foreground.length * 0.95);
  return { foreground, left, right, top, bottom, lo, hi };
}

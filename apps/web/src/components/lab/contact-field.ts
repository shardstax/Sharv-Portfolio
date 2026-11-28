/**
 * The contact finale's flow field. The title is rasterised into a small mask; a signed distance
 * field (positive outside the letters, negative inside) steers particles so they stream along the
 * outlines, slow down and glow inside the glyphs, and drift on with a little curl elsewhere.
 */
export type Field = { distance: Float32Array; width: number; height: number };
export type Flow = {
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  glow: Float32Array;
  speed: Float32Array;
};

const DIAGONAL = Math.SQRT2;

/** Chamfer distance from every cell to the nearest cell where `inside(cell)` is true. */
function chamfer(mask: Uint8Array, width: number, height: number, inside: boolean) {
  const far = width + height;
  const d = new Float32Array(width * height);
  for (let i = 0; i < d.length; i++) d[i] = !!mask[i] === inside ? 0 : far;
  const relax = (i: number, j: number, cost: number) => {
    if (d[j] + cost < d[i]) d[i] = d[j] + cost;
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (x > 0) relax(i, i - 1, 1);
      if (y > 0) {
        relax(i, i - width, 1);
        if (x > 0) relax(i, i - width - 1, DIAGONAL);
        if (x < width - 1) relax(i, i - width + 1, DIAGONAL);
      }
    }
  for (let y = height - 1; y >= 0; y--)
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (x < width - 1) relax(i, i + 1, 1);
      if (y < height - 1) {
        relax(i, i + width, 1);
        if (x < width - 1) relax(i, i + width + 1, DIAGONAL);
        if (x > 0) relax(i, i + width - 1, DIAGONAL);
      }
    }
  return d;
}

/** Signed distance in cells: positive outside the ink, negative inside, about zero on the outline. */
export function signedDistance(mask: Uint8Array, width: number, height: number): Field {
  const outside = chamfer(mask, width, height, true);
  const inside = chamfer(mask, width, height, false);
  const distance = new Float32Array(width * height);
  for (let i = 0; i < distance.length; i++) distance[i] = mask[i] ? 0.5 - inside[i] : outside[i] - 0.5;
  return { distance, width, height };
}

/** Distance and its gradient (pointing away from the letters) at a point in 0..1 field space. */
export function sampleField(field: Field, u: number, v: number) {
  const { distance, width, height } = field;
  const x = Math.min(width - 2, Math.max(1, Math.round(u * (width - 1))));
  const y = Math.min(height - 2, Math.max(1, Math.round(v * (height - 1))));
  const i = y * width + x;
  return {
    d: distance[i],
    gx: (distance[i + 1] - distance[i - 1]) / 2,
    gy: (distance[i + width] - distance[i - width]) / 2,
  };
}

export function createFlow(count: number, random: () => number = Math.random): Flow {
  const flow: Flow = {
    x: new Float32Array(count),
    y: new Float32Array(count),
    vx: new Float32Array(count),
    vy: new Float32Array(count),
    glow: new Float32Array(count),
    speed: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    flow.x[i] = random();
    flow.y[i] = random();
    flow.speed[i] = 0.05 + 0.07 * random();
  }
  return flow;
}

/**
 * Moves every particle one step. Velocities are in field units per second; the field's aspect
 * (width / height in screen pixels) keeps the tangent direction true on screen.
 */
export function advect(
  flow: Flow,
  field: Field,
  dt: number,
  time: number,
  aspect: number,
  random: () => number = Math.random,
) {
  const band = 5;
  for (let i = 0; i < flow.x.length; i++) {
    const u = flow.x[i],
      v = flow.y[i];
    const { d, gx, gy } = sampleField(field, u, v);
    const length = Math.hypot(gx, gy) || 1;
    // Tangent to the outline, turned so it keeps heading right.
    let tx = -gy / length,
      ty = gx / length;
    if (tx < 0) {
      tx = -tx;
      ty = -ty;
    }
    const near = Math.exp(-Math.abs(d) / band);
    const curl = Math.sin(v * 9 + time * 0.35 + i * 0.001) * 0.6 + Math.sin(u * 5 - time * 0.21) * 0.4;
    const base = flow.speed[i];
    let ax = 1 - near + tx * near * 1.35;
    let ay = curl * 0.35 * (1 - near) + ty * near * 1.35;
    if (d < 0) {
      // Inside a glyph: slow and bright, nudged back toward the outline.
      ax *= 0.32;
      ay = ay * 0.32 + (gy / length) * 0.25;
    }
    const target = base * (d < 0 ? 0.6 : 1);
    const ease = 1 - Math.exp(-dt * 5);
    flow.vx[i] += (ax * target - flow.vx[i]) * ease;
    flow.vy[i] += (ay * target * aspect - flow.vy[i]) * ease;
    flow.x[i] = u + flow.vx[i] * dt;
    flow.y[i] = v + flow.vy[i] * dt;
    // Light belongs to the letters: streams fade almost out away from the outlines.
    flow.glow[i] += ((d < 0 ? 0.9 : 0.05 + 0.95 * near * near) - flow.glow[i]) * ease;
    if (flow.x[i] > 1.02 || flow.y[i] < -0.02 || flow.y[i] > 1.02) {
      flow.x[i] = -0.02 * random();
      flow.y[i] = random();
      flow.vx[i] = flow.vy[i] = 0;
      flow.glow[i] = 0;
    }
  }
}

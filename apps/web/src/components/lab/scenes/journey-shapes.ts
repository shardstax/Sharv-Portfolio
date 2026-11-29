type Random = () => number;
const tau = Math.PI * 2;

function satelliteHull(out: Float32Array, at: number, random: Random) {
  const part = random(),
    u = random(),
    v = random();
  let x, y, z;
  if (part < 0.28) {
    // Sample all six faces of the instrument bus.
    const side = Math.floor(random() * 6),
      sign = side % 2 ? 1 : -1;
    x = 0.28 * (side < 2 ? sign : 2 * u - 1);
    y = 0.23 * (side >= 2 && side < 4 ? sign : side < 2 ? 2 * u - 1 : 2 * v - 1);
    z = 0.2 * (side >= 4 ? sign : 2 * v - 1);
  } else if (part < 0.85) {
    const side = random() < 0.5 ? -1 : 1;
    // Bus-to-wing spars and the silver conductors between photovoltaic cells.
    const panel = random();
    x = panel < 0.1 ? 0 : ((panel < 0.47 ? Math.round(u * 4) / 4 : u) - 0.5) * 0.48;
    y =
      side *
      (panel < 0.1
        ? 0.23 + 0.15 * v
        : 0.38 + 0.81 * (panel > 0.47 && panel < 0.86 ? Math.round(v * 8) / 8 : v));
    z = y * 0.09;
  } else if (part < 0.92) {
    x = 0.25 + u * 0.36;
    y = 0;
    z = u * 0.24;
  } else {
    const r = Math.sqrt(u) * 0.22;
    x = 0.52 + 1.7 * r * r;
    y = r * Math.cos(tau * v);
    z = 0.23 + r * Math.sin(tau * v);
  }
  out.set([x, y, z, 0], at);
}

function buildJourneyShapes(count: number) {
  let state = 17041;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const satellite = new Float32Array(count * 4);
  const belt = new Float32Array(count * 3);
  const ring = new Float32Array(count * 3);
  const wave = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const lane = i % 20,
      at = i * 3;
    if (lane < 2) satelliteHull(satellite, i * 4, random);
    else {
      const trail = lane < 9,
        t = random();
      satellite.set(
        [t * (trail ? (tau * 140) / 360 : tau), random() - 0.5, random() - 0.5, trail ? 1 : 2],
        i * 4,
      );
    }
    let radius = 1.25 + 0.175 * (random() + random());
    // Compress the occupied lanes to leave two narrow empty divisions.
    radius = 1.25 + (radius - 1.25) * 0.91;
    if (radius > 1.37) radius += 0.019;
    if (radius > 1.48) radius += 0.012;
    belt.set([random() * tau, radius, (random() - 0.5) * 0.023], at);
    const halo = i % 5 === 0;
    ring.set(
      [random() * tau, (random() - 0.5) * (halo ? 0.078 : 0.009), (random() - 0.5) * (halo ? 0.034 : 0.003)],
      at,
    );
    wave.set([random() * 2 - 1, i % 6, (random() - 0.5) * (i % 7 === 0 ? 0.17 : 0.045)], at);
  }
  return { satellite, belt, ring, wave };
}

// Only the current tier is retained, including across canvas context recovery.
let cached: ReturnType<typeof buildJourneyShapes> | undefined;
export function journeyShapes(count: number) {
  if (cached?.satellite.length !== count * 4) cached = buildJourneyShapes(count);
  return cached;
}

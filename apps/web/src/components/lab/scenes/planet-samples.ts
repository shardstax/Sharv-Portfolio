const goldenAngle = Math.PI * (3 - Math.sqrt(5));

function lattice(x: number, y: number, z: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const u = smooth(x - ix),
    v = smooth(y - iy),
    w = smooth(z - iz);
  let value = 0;
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++)
        value += lattice(ix + i, iy + j, iz + k) * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w);
  return value;
}

export function planetSamples(count: number) {
  const positions = new Float32Array(count * 3),
    land = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count,
      r = Math.sqrt(1 - y * y);
    const x = r * Math.cos(goldenAngle * i),
      z = r * Math.sin(goldenAngle * i);
    positions.set([x, y, z], i * 3);
    land[i] = noise(x * 2.7 + 0.3, y * 2.7, z * 2.7) * 0.72 + noise(x * 7, y * 7, z * 7) * 0.28;
  }
  return { positions, land };
}

const TAU = Math.PI * 2;

function sampleMark(initials: string) {
  const sample = document.createElement('canvas');
  sample.width = 260;
  sample.height = 104;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  const points: number[] = [];
  if (!ctx) return points;
  ctx.fillStyle = 'white';
  ctx.font = '600 82px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, 130, 54, 238);
  const { data } = ctx.getImageData(0, 0, 260, 104);
  for (let y = 0; y < 104; y += 2)
    for (let x = 0; x < 260; x += 2) if (data[(y * 260 + x) * 4 + 3] > 128) points.push(x - 130, y - 52);
  return points;
}

export function gateParticles(canvas: HTMLCanvasElement, initials: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const mark = sampleMark(initials);
  const count = matchMedia('(max-width: 720px)').matches ? 1800 : 2800;
  const dust = Array.from({ length: count }, (_, i) => {
    const direction = Math.random() * TAU;
    const speed = 1.5 + Math.random() * 1.2;
    return {
      radius: Math.random(),
      phase: ((i % 4) * TAU) / 4 + (Math.random() - 0.5) ** 3 * 9,
      height: Math.random() - 0.5,
      size: 0.55 + Math.random() ** 2 * 1.35,
      target: Math.floor((Math.random() * mark.length) / 2) * 2,
      dx: Math.cos(direction) * speed,
      dy: Math.sin(direction) * speed,
      x: 0,
      y: 0,
    };
  });
  let width = 0,
    height = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  return {
    resize,
    draw(time: number, progress: number, assembly: number, blast: number) {
      ctx.clearRect(0, 0, width, height);
      const radius = Math.hypot(width, height) * 0.68;
      const cx = width / 2,
        cy = height / 2;
      const glyphScale = Math.min(0.76, width / 540);
      const blend = assembly * assembly * (3 - 2 * assembly);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, Math.min(width, height) * 0.34));
      glow.addColorStop(0, `rgba(222,239,255,${(0.1 + progress * 0.23) * (1 - blend) * (1 - blast)})`);
      glow.addColorStop(0.18, `rgba(136,166,229,${0.08 * (1 - blast)})`);
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#edf4ff';
      const travel = radius * blast ** 1.55;
      // Batching luminance changes keeps the small canvas draws inexpensive.
      for (let i = 0; i < count; i++) {
        if (i % 100 === 0) ctx.globalAlpha = (0.18 + ((i / 100) % 6) * 0.125 + progress * 0.13) * (1 - blast);
        const p = dust[i];
        if (!blast) {
          const r = (1 + p.radius - ((time * 0.025) % 1)) % 1;
          const spread = radius * r ** (1.1 + progress * 0.55);
          const angle = p.phase + time * 0.13 + (1 - r) * (4.3 + progress * 4);
          const x = Math.cos(angle) * spread;
          const y = Math.sin(angle) * spread * 0.58 + p.height * spread * 0.28;
          const gather = i % 12 === 0 ? 0 : blend;
          p.x = x * (1 - gather) + (mark[p.target] ?? 0) * glyphScale * gather;
          p.y = (y - x * 0.18) * (1 - gather) + ((mark[p.target + 1] ?? 0) * glyphScale - 16) * gather;
        }

        ctx.fillRect(cx + p.x + p.dx * travel, cy + p.y + p.dy * travel, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      if (blast > 0) {
        const wave = radius * 1.15 * (1 - (1 - blast) ** 2);
        ctx.beginPath();
        ctx.arc(cx, cy, wave, 0, TAU);
        ctx.strokeStyle = `rgba(223,240,255,${(1 - blast) * 0.85})`;
        ctx.lineWidth = 1 + 2.5 * (1 - blast);
        ctx.stroke();
      }
    },
  };
}

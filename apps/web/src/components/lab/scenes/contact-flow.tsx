import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, type BufferAttribute, type LineSegments } from 'three';
import { advect, createFlow, signedDistance, type Field, type Flow } from '../contact-field';
import type { LabStore } from '../lab-store';
import { quality } from '../quality';
import { flowFragment, flowVertex } from '../shaders/contact';

/** The field reaches past the title so streams can approach and leave the letters. */
const REACH = { left: 0.18, right: 0.18, top: 0.75, bottom: 0.9 };
const FIELD_WIDTH = 260;

/** Draws each word of the live title into a mask at its exact on-screen position. */
function rasterise(title: HTMLElement): { field: Field; ratio: number } | null {
  const box = title.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const width = box.width * (1 + REACH.left + REACH.right);
  const height = box.height * (1 + REACH.top + REACH.bottom);
  const cells = FIELD_WIDTH / width;
  const canvas = document.createElement('canvas');
  canvas.width = FIELD_WIDTH;
  canvas.height = Math.max(24, Math.round(height * cells));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const style = getComputedStyle(title);
  ctx.setTransform(cells, 0, 0, cells, box.width * REACH.left * cells, box.height * REACH.top * cells);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.letterSpacing = style.letterSpacing;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'white';
  const ascent = ctx.measureText('H').fontBoundingBoxAscent;
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (const match of text.matchAll(/\S+/gu)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      ctx.fillText(match[0], rect.left - box.left, rect.top - box.top + ascent);
    }
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const mask = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] > 110 ? 1 : 0;
  return { field: signedDistance(mask, canvas.width, canvas.height), ratio: width / height };
}

export function ContactFlow({
  store,
  primary,
  secondary,
}: {
  store: LabStore;
  primary: string;
  secondary: string;
}) {
  const lines = useRef<LineSegments>(null);
  const position = useRef<BufferAttribute>(null);
  const glow = useRef<BufferAttribute>(null);
  const [field, setField] = useState<{ field: Field; ratio: number } | null>(null);
  const count = quality[store.tier].contactFlow;
  const flow = useRef<Flow | null>(null);
  const buffers = useMemo(
    () => ({ position: new Float32Array(count * 6), glow: new Float32Array(count * 2) }),
    [count],
  );
  const uniforms = useMemo(
    () => ({ uPrimary: { value: new Color(primary) }, uSecondary: { value: new Color(secondary) } }),
    [primary, secondary],
  );
  const clock = useRef(0);

  useEffect(() => {
    const title = document.querySelector<HTMLElement>('[data-lab-contact-title]');
    if (!title) return;
    let cancelled = false;
    const build = () => {
      if (!cancelled) setField(rasterise(title));
    };
    const resize = new ResizeObserver(build);
    document.fonts.ready.then(() => {
      if (cancelled) return;
      build();
      resize.observe(title);
    });
    return () => {
      cancelled = true;
      resize.disconnect();
    };
  }, []);

  // Let the streams settle before the first frame, so a still frame (reduced motion) reads well.
  useEffect(() => {
    if (!field) return;
    const settled = createFlow(count);
    for (let step = 0; step < 150; step++) advect(settled, field.field, 1 / 30, step / 30, field.ratio);
    flow.current = settled;
    clock.current = 5;
    store.invalidate?.();
  }, [field, count, store]);

  useFrame(({ size, invalidate }, delta) => {
    const mesh = lines.current;
    const section = store.sections.contact;
    const streams = flow.current;
    const title = field && document.querySelector<HTMLElement>('[data-lab-contact-title]');
    if (!mesh || !position.current || !glow.current) return;
    mesh.visible = !!(section?.coverage && title && streams);
    if (!mesh.visible || !title || !field || !section || !streams) return;
    const dt = Math.min(delta, 0.05);
    clock.current += dt;
    if (!store.reduced) advect(streams, field.field, dt, clock.current, field.ratio);
    const box = title.getBoundingClientRect();
    const left = box.left - box.width * REACH.left;
    const top = box.top - box.height * REACH.top;
    const width = box.width * (1 + REACH.left + REACH.right);
    const height = box.height * (1 + REACH.top + REACH.bottom);
    const toX = (u: number) => ((left + u * width) / size.width) * 2 - 1;
    const toY = (v: number) => 1 - ((top + v * height) / size.height) * 2;
    // Seconds of motion each streak shows behind its head.
    const trail = 0.6;
    const p = position.current.array as Float32Array,
      g = glow.current.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const x = streams.x[i],
        y = streams.y[i];
      p[i * 6] = toX(x);
      p[i * 6 + 1] = toY(y);
      p[i * 6 + 3] = toX(x - streams.vx[i] * trail);
      p[i * 6 + 4] = toY(y - streams.vy[i] * trail);
      g[i * 2] = streams.glow[i] * section.coverage;
      g[i * 2 + 1] = 0;
    }
    position.current.needsUpdate = true;
    glow.current.needsUpdate = true;
    if (!store.reduced) invalidate();
  });

  return (
    <lineSegments ref={lines} frustumCulled={false} visible={false}>
      <bufferGeometry>
        <bufferAttribute ref={position} attach="attributes-position" args={[buffers.position, 3]} />
        <bufferAttribute ref={glow} attach="attributes-aGlow" args={[buffers.glow, 1]} />
      </bufferGeometry>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={flowVertex}
        fragmentShader={flowFragment}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={AdditiveBlending}
      />
    </lineSegments>
  );
}

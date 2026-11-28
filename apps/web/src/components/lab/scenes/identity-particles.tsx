import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  MathUtils,
  Vector2,
  Vector3,
  type Points,
  type ShaderMaterial,
} from 'three';
import type { LabSettings } from '@/server/validation';
import { quality } from '../quality';
import type { LabStore } from '../lab-store';
import { identityVertex, identityFragment } from '../shaders/identity';
import { sampleName, sampleOrb, samplePortrait } from './identity-samples';
import { vertexIndex } from './vertex-index';
import { PortraitStill } from './portrait-still';

export type IdentityProps = {
  name: string;
  family: string;
  accent: string;
  portrait?: LabSettings['portrait'];
  store: LabStore;
  onFailure: () => void;
  onOrb: () => void;
  onNameReady: () => void;
  onPortraitReady?: () => void;
};

export function IdentityParticles({
  name,
  family,
  accent,
  portrait,
  store,
  onFailure,
  onOrb,
  onNameReady,
  onPortraitReady,
}: IdentityProps) {
  const budget = quality[store.tier];
  const count = portrait ? budget.portrait : budget.name;
  const [letters, setLetters] = useState<Awaited<ReturnType<typeof sampleName>>>();
  const [cloud, setCloud] = useState<ReturnType<typeof sampleOrb>>();
  const points = useRef<Points>(null);
  const enteredAt = useRef<number | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    sampleName(name, family, count, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) {
          setLetters(result);
          onNameReady();
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) onFailure();
      });
    if (portrait) {
      samplePortrait(portrait, count, abort.signal)
        .catch(() => (abort.signal.aborted ? null : sampleOrb(count)))
        .then((result) => {
          if (!abort.signal.aborted && result) {
            setCloud(result);
            if (!result.photo) onOrb();
            onPortraitReady?.();
          }
        });
    }
    return () => abort.abort();
  }, [name, family, portrait, count, onFailure, onOrb, onNameReady, onPortraitReady]);
  const indices = useMemo(() => vertexIndex(count), [count]);
  const uniforms = useMemo(
    () => ({
      uNameLayout: { value: new Vector3() },
      uFaceLayout: { value: new Vector3() },
      uAccent: { value: new Color(accent) },
      uPointer: { value: new Vector2() },
      uRotation: { value: new Vector2() },
      uMorph: { value: 0 },
      uTurn: { value: 0 },
      uIntroSeconds: { value: 0 },
      uScatter: { value: 0 },
      uMotion: { value: 0 },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uNameCount: { value: budget.name },
      uOpacity: { value: 0 },
      uDensity: { value: 1 },
      uPhotoAspect: { value: 0 },
      uPush: { value: 0 },
    }),
    [accent, budget],
  );
  const material = useRef<ShaderMaterial & { uniforms: typeof uniforms }>(null);
  useFrame(({ viewport, size, gl, clock, invalidate }, delta) => {
    if (store.booting) enteredAt.current = null;
    else enteredAt.current ??= clock.elapsedTime;
    if (!points.current || !material.current || !letters) return;
    const { hero, portrait: face } = store.sections;
    const a = hero?.coverage ?? 0,
      b = face?.coverage ?? 0;
    points.current.visible = !!(hero?.nearby || face?.nearby) && a + b > 0;
    if (!points.current.visible) return;
    const u = material.current.uniforms;
    const morph = cloud ? MathUtils.smoothstep(b / (a + b), 0, 1) : 0;
    const { width: w, height: h } = viewport;
    const mobile = size.width <= 720;
    const gutter = mobile ? 16 / size.width : Math.max(0.084, (size.width - 1320) / (2 * size.width));
    const nameWidth = Math.min(w * (1 - 2 * gutter), h * 0.21 * letters.aspect);
    u.uNameLayout.value.set((-0.5 + gutter) * w + nameWidth / 2, h * 0.11, nameWidth);
    const hasFace = cloud?.photo;
    u.uPhotoAspect.value = cloud?.photo ? cloud.aspect : 0;
    const faceWidth = mobile ? w * 0.78 : w * (hasFace ? 0.44 : 0.6);
    // A slow push-in as the portrait section scrolls through, then a gentle pull back.
    const zoom = !store.reduced
      ? 0.9 + 0.16 * Math.sin(Math.PI * MathUtils.clamp(face?.progress ?? 0.5, 0, 1))
      : 1;
    const faceHeight = Math.min(h * (mobile ? 0.38 : 0.68), faceWidth / (cloud?.aspect ?? 1)) * zoom;
    const nameDensity = (((nameWidth / w) * size.width) / 1150) * Math.sqrt(24000 / budget.name);
    const faceDensity = (((faceHeight / h) * size.height) / 580) * Math.sqrt(90000 / budget.portrait);
    u.uDensity.value = MathUtils.clamp(MathUtils.lerp(nameDensity, faceDensity, morph), 0.52, 1.8);
    u.uFaceLayout.value.set(mobile || !hasFace ? 0 : -w * 0.22, mobile ? h * 0.18 : 0, faceHeight);
    const motion = !store.reduced;
    const pointer = store.pointer;
    const k = motion ? 1 - Math.exp(-Math.min(delta, 0.1) * 7.5) : 1;
    if (pointer.inside) u.uPointer.value.lerp({ x: (pointer.x * w) / 2, y: (pointer.y * h) / 2 }, k);
    u.uPush.value = MathUtils.lerp(u.uPush.value, motion && pointer.inside ? 1 : 0, k);
    u.uRotation.value.x = MathUtils.lerp(
      u.uRotation.value.x,
      motion && pointer.inside ? (pointer.x * Math.PI) / 70 : 0,
      k,
    );
    u.uRotation.value.y = MathUtils.lerp(
      u.uRotation.value.y,
      motion && pointer.inside ? (-pointer.y * Math.PI) / 110 : 0,
      k,
    );
    // Pointing left turns the head toward the three-quarter photo.
    // The turn snaps rather than following the pointer, so the in-between scan only flashes by.
    const turn = motion && pointer.inside && cloud?.turnColors && pointer.x < -0.33 ? 1 : 0;
    u.uTurn.value = MathUtils.lerp(u.uTurn.value, turn, k * 0.45);
    u.uScatter.value = MathUtils.lerp(u.uScatter.value, motion && pointer.pressed ? 1 : 0, k);
    u.uIntroSeconds.value = enteredAt.current === null ? 0 : clock.elapsedTime - enteredAt.current;
    if (!motion && a > 0 && enteredAt.current !== null && u.uIntroSeconds.value < 0.6) invalidate();
    u.uMotion.value = motion ? 1 : 0;
    u.uTime.value = motion ? u.uTime.value + Math.min(delta, 0.1) : 0;
    u.uMorph.value = morph;
    u.uDpr.value = gl.getPixelRatio();
    u.uOpacity.value = Math.min(1, a + (cloud ? b : 0)) * (hasFace ? 1 : 1 - 0.68 * morph);
    points.current.geometry.setDrawRange(0, morph > 0 ? count : budget.name);
  });
  if (!letters) return null;
  return (
    <>
      <points ref={points} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[letters.positions, 3]} />
          <bufferAttribute
            attach="attributes-portraitPosition"
            args={[cloud?.positions ?? letters.positions, 3]}
          />
          <bufferAttribute attach="attributes-portraitColor" args={[cloud?.colors ?? letters.positions, 3]} />
          <bufferAttribute
            attach="attributes-turnPosition"
            args={[cloud?.turnPositions ?? cloud?.positions ?? letters.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-turnColor"
            args={[cloud?.turnColors ?? cloud?.colors ?? letters.positions, 3]}
          />
          <bufferAttribute attach="attributes-aIndex" args={[indices, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={identityVertex}
          fragmentShader={identityFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
      {cloud?.still && <PortraitStill still={cloud.still} shared={uniforms} />}
    </>
  );
}

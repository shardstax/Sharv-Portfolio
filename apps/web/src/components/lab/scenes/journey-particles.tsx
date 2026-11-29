import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, MathUtils, type Points, type ShaderMaterial } from 'three';
import type { LabSettings } from '@/server/validation';
import { quality } from '../quality';
import { SECTION_ORDER, type LabStore } from '../lab-store';
import { journeyVertex, journeyFragment } from '../shaders/journey';
import { sampleName, sampleOrb, samplePortrait } from './identity-samples';
import { vertexIndex } from './vertex-index';
import { PortraitStill } from './portrait-still';
import { PortraitStatic } from './portrait-static';
import { journeyShapes } from './journey-shapes';
import { journeyUniforms, layoutJourney } from './journey-layout';
import type { PlanetOrbit } from './use-planet-orbit';

/** How long the visitor must hold for the face to scatter across the whole screen. */
const SCATTER_BUILD_SECONDS = 2.2;
/** How slowly the particles drift home after release (the time constant of the decay). */
const SCATTER_RETURN_SECONDS = 1.5;

export type JourneyProps = {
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

export function JourneyParticles({
  name,
  family,
  accent,
  secondary,
  portrait,
  store,
  work,
  orbit,
  onFailure,
  onOrb,
  onNameReady,
  onPortraitReady,
}: JourneyProps & { secondary: string; work: boolean; orbit: PlanetOrbit }) {
  const budget = quality[store.tier],
    count = budget.portrait;
  const [letters, setLetters] = useState<Awaited<ReturnType<typeof sampleName>>>();
  const [cloud, setCloud] = useState<ReturnType<typeof sampleOrb>>();
  const points = useRef<Points>(null);
  const enteredAt = useRef<number | null>(null);
  const [electricity] = useState(() => new PortraitStatic());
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
  const shapes = useMemo(() => journeyShapes(count), [count]);
  const uniforms = useMemo(
    () => journeyUniforms(accent, secondary, budget.name, orbit),
    [accent, secondary, budget.name, orbit],
  );
  const parameters = useMemo(() => ({ uniforms }), [uniforms]);
  const material = useRef<ShaderMaterial & { uniforms: typeof uniforms }>(null);
  useFrame(({ viewport, size, gl, clock, invalidate }, delta) => {
    if (store.booting) enteredAt.current = null;
    else enteredAt.current ??= clock.elapsedTime;
    if (!points.current || !material.current || !letters) return;
    const index = Math.floor(store.stage);
    const from = store.stageKeys[index],
      to = store.stageKeys[Math.ceil(store.stage)] ?? from;
    const u = material.current.uniforms;
    points.current.visible = !!from && !!(store.sections[from]?.coverage || store.sections[to]?.coverage);
    u.uFacePresence.value = 0;
    const motion = !store.reduced;
    const dt = Math.min(0.1, delta);
    const calm = u.uGlitch.value === 0;
    u.uGlitch.value = electricity.advance(
      dt,
      motion && !store.booting && !!store.sections.portrait?.coverage && !!cloud?.photo,
    );
    u.uGlitchSeed.value = electricity.seed;
    if (calm && u.uGlitch.value > 0) store.cue?.('crackle');
    if (!points.current.visible) {
      // Off screen the portrait is whole again, and so is the music.
      u.uScatter.value = 0;
      store.muffle?.(0);
      return;
    }
    u.uFrom.value = SECTION_ORDER.findIndex((key) => key === from);
    u.uTo.value = SECTION_ORDER.findIndex((key) => key === to);
    u.uTravel.value = store.stage - index;
    u.uFacePresence.value = from === 'portrait' ? 1 : to === 'portrait' ? u.uTravel.value : 0;
    layoutJourney(u, store, viewport, size, letters.aspect, cloud, count);
    const { width: w, height: h } = viewport;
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
    // Holding builds the scatter up over a couple of seconds; letting go eases it back slowly.
    const scatter = u.uScatter.value;
    u.uScatter.value =
      motion && pointer.pressed
        ? Math.min(1, scatter + dt / SCATTER_BUILD_SECONDS)
        : scatter > 0.002
          ? scatter * Math.exp(-dt / SCATTER_RETURN_SECONDS)
          : 0;
    store.muffle?.(u.uScatter.value);

    u.uIntroSeconds.value = !motion
      ? 4.2
      : enteredAt.current === null
        ? 0
        : clock.elapsedTime - enteredAt.current;
    u.uMotion.value = Number(motion);
    u.uTime.value = motion ? u.uTime.value + dt : 0;
    u.uDpr.value = gl.getPixelRatio();
    u.uBeltYaw.value = store.skillsYaw();
    u.uWorkSpin.value = store.workSpin % (2 * Math.PI);
    u.uWorkVisible.value = Number(work);
    // The signal swells as the visitor scrolls through Contact, and surges as they type.
    const typed = Math.max(0, 1 - (performance.now() - store.signalAt) / 1200) ** 2;
    const swell = Math.sin(Math.PI * (store.sections.contact?.through ?? 0)) * 0.45;
    u.uSurge.value = motion ? Math.max(typed, swell) : 0;
    points.current.geometry.setDrawRange(0, from === 'hero' && to === 'hero' ? budget.name : count);
    if (motion && !store.booting) invalidate();
  });
  if (!letters) return null;
  return (
    <>
      <points ref={points} name="journey-particles" frustumCulled={false}>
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
          <bufferAttribute attach="attributes-satellite" args={[shapes.satellite, 4]} />
          <bufferAttribute attach="attributes-belt" args={[shapes.belt, 3]} />
          <bufferAttribute attach="attributes-ring" args={[shapes.ring, 3]} />
          <bufferAttribute attach="attributes-wave" args={[shapes.wave, 3]} />
          <bufferAttribute attach="attributes-aIndex" args={[indices, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={material}
          args={[parameters]}
          vertexShader={journeyVertex}
          fragmentShader={journeyFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
      {cloud?.still && <PortraitStill still={cloud.still} shared={uniforms} />}
    </>
  );
}

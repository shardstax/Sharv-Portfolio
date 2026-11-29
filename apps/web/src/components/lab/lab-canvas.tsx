'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction, type ChromaticAberrationEffect } from 'postprocessing';
import { HalfFloatType, UnsignedByteType, WebGLRenderTarget, type Object3D, type WebGLRenderer } from 'three';
import { type LabStore } from './lab-store';
import { quality } from './quality';
import { JourneyParticles, type JourneyProps } from './scenes/journey-particles';
import { LightRibbons } from './scenes/light-ribbons';
import type { Constellation } from './constellation';
import { ExperiencePlanet } from './scenes/experience-planet';
import { usePlanetOrbit } from './scenes/use-planet-orbit';
import { SkillConstellation } from './scenes/skill-constellation';

/** The colour format the effect composer renders the scene into. */
const sceneBufferType = (gl: WebGLRenderer) =>
  gl.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType;

function FrameEvents({
  store,
  onReady,
  onFailure,
}: {
  store: LabStore;
  onReady: () => void;
  onFailure: () => void;
}) {
  const { gl, invalidate } = useThree();
  const ready = useRef(false);
  const warmed = useRef(false);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault();
      onFailure();
    };
    canvas.addEventListener('webglcontextlost', lost);
    store.update({ invalidate });
    invalidate();
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      store.update({ invalidate: null });
    };
  }, [gl, invalidate, store, onFailure]);
  useFrame(({ scene, camera }) => {
    // Draw every scene once into a 1×1 target up front, including those still hidden below the
    // fold. ANGLE on Direct3D builds a program's pixel shader for each target format at its first
    // draw, which otherwise freezes the page for seconds the first time a section comes into
    // view. The target matches the format the effect composer renders the scene into.
    if (!warmed.current && gl.info.render.frame > 0 && scene.getObjectByName('journey-particles')) {
      warmed.current = true;
      const hidden: Object3D[] = [];
      scene.traverse((object) => {
        if (!object.visible) {
          hidden.push(object);
          object.visible = true;
        }
      });
      const target = new WebGLRenderTarget(1, 1, { type: sceneBufferType(gl), depthBuffer: false });
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(previous);
      target.dispose();
      hidden.forEach((object) => (object.visible = false));
      invalidate();
    }
    if (!ready.current && gl.info.render.frame > 0) {
      ready.current = true;
      onReady();
    }
    if (!ready.current) invalidate();
  }, 2);
  return null;
}

/** How far the camera swings with the pointer, in scene units, sideways and vertically. */
const PARALLAX = { x: 0.7, y: 0.42 };
/** How far the camera flies in, and how much it rolls, halfway through a hand-over. */
const SWOOP = { dolly: 1.1, roll: 0.035 };

/**
 * The camera swings gently with the pointer around the centre of the scene, so the depth already
 * in the particles, the planet and the face reads as real 3D, and flies in a little during each
 * hand-over so the travelling particles feel like a journey. It settles over the chapters whose
 * WebGL shapes must stay aligned with page elements (the skills globe and the work cards).
 */
function CameraRig({ store }: { store: LabStore }) {
  const eased = useRef({ x: 0, y: 0, swoop: 0 });
  useFrame(({ camera, invalidate }, delta) => {
    const pinned = Math.max(store.sections.skills?.coverage ?? 0, store.sections.work?.coverage ?? 0);
    // The pointer steers on desktop, the phone's tilt on touch screens.
    const source = store.pointer.inside ? store.pointer : store.tilt.active ? store.tilt : null;
    const weight = store.reduced || !source ? 0 : 1 - pinned;
    const travel = store.reduced ? 0 : Math.sin(Math.PI * (store.stage - Math.floor(store.stage)));
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 3.2);
    const current = eased.current;
    const next = {
      x: (source?.x ?? 0) * PARALLAX.x * weight,
      y: (source?.y ?? 0) * PARALLAX.y * weight,
      swoop: travel,
    };
    const moving =
      Math.abs(next.x - current.x) + Math.abs(next.y - current.y) + Math.abs(next.swoop - current.swoop) >
      0.0005;
    if (!moving) return;
    current.x += (next.x - current.x) * k;
    current.y += (next.y - current.y) * k;
    current.swoop += (next.swoop - current.swoop) * Math.min(1, k * 2.5);
    camera.position.set(current.x, current.y, 8 - SWOOP.dolly * current.swoop);
    camera.up.set(Math.sin(SWOOP.roll * current.swoop), Math.cos(SWOOP.roll * current.swoop), 0);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, -3);
  return null;
}

function Optics({ store }: { store: LabStore }) {
  const settings = quality[store.tier];
  const gl = useThree((state) => state.gl);
  const frameBufferType = sceneBufferType(gl);
  const aberration = useRef<ChromaticAberrationEffect>(null);
  useFrame(() => {
    if (!aberration.current) return;
    const speed =
      Math.min(3, Math.abs(store.velocity)) * Math.exp(-(performance.now() - store.measuredAt) / 100);
    aberration.current.offset.set(speed * 0.00032, speed * 0.00007);
  });
  return (
    <EffectComposer multisampling={0} depthBuffer={false} frameBufferType={frameBufferType}>
      <Bloom
        intensity={settings.bloom}
        luminanceThreshold={0.65}
        luminanceSmoothing={0.25}
        mipmapBlur
        levels={store.tier === 'low' ? 3 : 5}
      />
      {settings.chromatic && !store.reduced && <ChromaticAberration ref={aberration} offset={[0, 0]} />}
      {!store.reduced && <Noise opacity={0.018} blendFunction={BlendFunction.SOFT_LIGHT} />}
      <Vignette offset={0.22} darkness={0.42} />
    </EffectComposer>
  );
}

type SceneProps = JourneyProps & {
  secondary: string;
  roleCount: number;
  constellation?: Constellation;
  experience: boolean;
  work: boolean;
};

function Scenes({ secondary, roleCount, constellation, experience, work, ...props }: SceneProps) {
  const { store } = props;
  const orbit = usePlanetOrbit(store, roleCount, experience);
  return (
    <>
      <LightRibbons store={store} primary={props.accent} secondary={secondary} />
      <JourneyParticles {...props} secondary={secondary} orbit={orbit} work={work} />
      {experience && (
        <ExperiencePlanet
          store={store}
          orbit={orbit}
          roleCount={roleCount}
          primary={props.accent}
          secondary={secondary}
        />
      )}
      {!!constellation?.stars.length && (
        <SkillConstellation
          store={store}
          model={constellation}
          primary={props.accent}
          secondary={secondary}
        />
      )}
    </>
  );
}

export default function LabCanvas({
  onReady,
  ground,
  ...props
}: SceneProps & { onReady: () => void; ground: string }) {
  const { store } = props;
  return (
    <div className="lab-canvas" aria-hidden="true">
      <Canvas
        frameloop="demand"
        style={{ pointerEvents: 'none' }}
        dpr={[1, quality[store.tier].dpr]}
        camera={{ position: [0, 0, 8], fov: 40, near: 0.1, far: 40 }}
        gl={{ alpha: false, antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[ground]} />
        <FrameEvents store={store} onReady={onReady} onFailure={props.onFailure} />
        <CameraRig store={store} />
        <Scenes {...props} />
        <Optics store={store} />
      </Canvas>
    </div>
  );
}

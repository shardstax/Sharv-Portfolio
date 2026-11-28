'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction, type ChromaticAberrationEffect } from 'postprocessing';
import { HalfFloatType, UnsignedByteType, WebGLRenderTarget, type Object3D, type WebGLRenderer } from 'three';
import { type LabStore } from './lab-store';
import { quality } from './quality';
import { IdentityParticles, type IdentityProps } from './scenes/identity-particles';
import { LightRibbons } from './scenes/light-ribbons';
import type { Constellation } from './constellation';
import { ExperienceBeam } from './scenes/experience-beam';
import { SkillConstellation } from './scenes/skill-constellation';
import { ContactFlow } from './scenes/contact-flow';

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
    if (!warmed.current && gl.info.render.frame > 0) {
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
    if (!store.reduced && (store.sections.hero?.coverage || store.sections.portrait?.coverage)) invalidate();
  }, 2);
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

export default function LabCanvas({
  secondary,
  onReady,
  roleCount,
  constellation,
  contact,
  ...props
}: IdentityProps & {
  secondary: string;
  onReady: () => void;
  roleCount: number;
  constellation?: Constellation;
  contact: boolean;
}) {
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
        <color attach="background" args={['#05060a']} />
        <FrameEvents store={store} onReady={onReady} onFailure={props.onFailure} />
        <LightRibbons store={store} primary={props.accent} secondary={secondary} />
        <IdentityParticles {...props} />
        {roleCount > 0 && (
          <ExperienceBeam store={store} count={roleCount} primary={props.accent} secondary={secondary} />
        )}
        {!!constellation?.stars.length && (
          <SkillConstellation
            store={store}
            model={constellation}
            primary={props.accent}
            secondary={secondary}
          />
        )}
        {contact && <ContactFlow store={store} primary={props.accent} secondary={secondary} />}
        <Optics store={store} />
      </Canvas>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  DataTexture,
  FloatType,
  MathUtils,
  NearestFilter,
  RGBAFormat,
  type Points,
  type ShaderMaterial,
} from 'three';
import type { LabSettings } from '@/server/validation';
import { quality } from '../quality';
import type { LabSection, LabStore } from '../lab-store';
import { sceneId, storyFragment, storyVertex } from '../shaders/story';
import { sampleName, sampleOrb, samplePortrait } from './identity-samples';
import { vertexIndex } from './vertex-index';
import { PortraitStill } from './portrait-still';
import { PortraitStatic } from './portrait-static';
import { layoutStory, storyUniforms } from './story-layout';
import { ChapterClock } from './story/chapter-clock';
import { isPluginScene, type SceneContext } from './story/plugin';
import { STORY_PLUGINS } from './story/registry';
import { buildSceneTargets, TARGET_WIDTH } from './story/scene-targets';

/** How long the visitor must hold for the face to scatter across the whole screen. */
const SCATTER_BUILD_SECONDS = 2.2;
/** How slowly the particles drift home after release (the time constant of the decay). */
const SCATTER_RETURN_SECONDS = 1.5;
/** Under reduced motion every scene shows its settled pose, long after its arrival. */
const SETTLED_SECONDS = 60;

export type StoryParticlesProps = {
  name: string;
  family: string;
  accent: string;
  secondary: string;
  portrait?: LabSettings['portrait'];
  chapters: readonly Pick<LabSection, 'key' | 'scene'>[];
  context: SceneContext;
  store: LabStore;
  onFailure: () => void;
  onOrb: () => void;
  onNameReady: () => void;
  onPortraitReady?: () => void;
};

/** Every scene the story uses, laid out once in a float texture the shader reads by particle. */
function useSceneTargets(chapters: StoryParticlesProps['chapters'], count: number, context: SceneContext) {
  const targets = useMemo(() => {
    const scenes = new Set(chapters.map(({ scene }) => scene).filter(isPluginScene));
    const built = buildSceneTargets(
      [...scenes].map((scene) => STORY_PLUGINS[scene]),
      count,
      context,
    );
    const texture = new DataTexture(built.data, TARGET_WIDTH, built.height, RGBAFormat, FloatType);
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    return { texture, rows: built.rows, blocks: built.blocks };
  }, [chapters, count, context]);
  useEffect(() => () => targets.texture.dispose(), [targets]);
  return targets;
}

export function StoryParticles({
  name,
  family,
  accent,
  secondary,
  portrait,
  chapters,
  context,
  store,
  onFailure,
  onOrb,
  onNameReady,
  onPortraitReady,
}: StoryParticlesProps) {
  const budget = quality[store.tier],
    count = budget.portrait;
  const [letters, setLetters] = useState<Awaited<ReturnType<typeof sampleName>>>();
  const [cloud, setCloud] = useState<ReturnType<typeof sampleOrb>>();
  const points = useRef<Points>(null);
  const enteredAt = useRef<number | null>(null);
  const [electricity] = useState(() => new PortraitStatic());
  const [chapterClock] = useState(() => new ChapterClock());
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
  const targets = useSceneTargets(chapters, count, context);
  const uniforms = useMemo(
    () => storyUniforms(accent, secondary, budget.name),
    [accent, secondary, budget.name],
  );
  const parameters = useMemo(() => ({ uniforms }), [uniforms]);
  const material = useRef<ShaderMaterial & { uniforms: typeof uniforms }>(null);
  useFrame(({ viewport, size, gl, clock, invalidate }, delta) => {
    if (store.booting) enteredAt.current = null;
    else enteredAt.current ??= clock.elapsedTime;
    if (!points.current || !material.current || !letters) return;
    const index = Math.floor(store.stage),
      next = Math.ceil(store.stage);
    const fromKey = store.stageKeys[index],
      toKey = store.stageKeys[next] ?? fromKey;
    const fromScene = store.stageScenes[index],
      toScene = store.stageScenes[next] ?? fromScene;
    const from = fromKey ? store.sections[fromKey] : undefined,
      to = toKey ? store.sections[toKey] : undefined;
    const u = material.current.uniforms;
    points.current.visible = !!fromScene && !!(from?.coverage || to?.coverage);
    u.uFacePresence.value = 0;
    const motion = !store.reduced;
    const dt = Math.min(0.1, delta);
    const restingScene = store.stageScenes[Math.round(store.stage)];
    const calm = u.uGlitch.value === 0;
    u.uGlitch.value = electricity.advance(
      dt,
      motion && !store.booting && points.current.visible && restingScene === 'face' && !!cloud?.photo,
    );
    u.uGlitchSeed.value = electricity.seed;
    if (calm && u.uGlitch.value > 0) store.cue?.('crackle');
    if (!points.current.visible) {
      // Off screen the portrait is whole again, and so is the music.
      u.uScatter.value = 0;
      store.muffle?.(0);
      return;
    }
    u.uTargets.value = targets.texture;
    u.uBlockRows.value = targets.rows;
    u.uFromScene.value = sceneId(fromScene);
    u.uToScene.value = sceneId(toScene);
    u.uFromBlock.value = targets.blocks.get(fromScene) ?? 0;
    u.uToBlock.value = targets.blocks.get(toScene) ?? 0;
    u.uTravel.value = store.stage - index;
    // The face is present while it holds the screen and fades with the flight in either direction.
    u.uFacePresence.value =
      fromScene === 'face' && toScene === 'face'
        ? 1
        : fromScene === 'face'
          ? 1 - u.uTravel.value
          : toScene === 'face'
            ? u.uTravel.value
            : 0;
    const times = chapterClock.advance(store.stage, clock.elapsedTime);
    if (motion) u.uSceneTimes.value.set(times.from, times.to);
    else u.uSceneTimes.value.set(SETTLED_SECONDS, SETTLED_SECONDS);
    u.uThroughs.value.set(from?.through ?? 0, to?.through ?? 0);
    const face = fromScene === 'face' ? from : toScene === 'face' ? to : undefined;
    layoutStory(u, viewport, size, letters.aspect, cloud, count, motion ? (face?.progress ?? 0.5) : null);
    const { width: w, height: h } = viewport;
    const pointer = store.pointer;
    const k = motion ? 1 - Math.exp(-Math.min(delta, 0.1) * 7.5) : 1;
    if (pointer.inside) u.uPointer.value.lerp({ x: (pointer.x * w) / 2, y: (pointer.y * h) / 2 }, k);
    const box = u.uBox.value;
    u.uPointerScene.value.set((u.uPointer.value.x - box.x) / box.z, (u.uPointer.value.y - box.y) / box.z);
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
    // The contact signal swells as the visitor scrolls through its chapter, and surges as they type.
    const contact = fromScene === 'contact' ? from : toScene === 'contact' ? to : undefined;
    const typed = Math.max(0, 1 - (performance.now() - store.signalAt) / 1200) ** 2;
    const swell = Math.sin(Math.PI * (contact?.through ?? 0)) * 0.45;
    u.uSurge.value = motion ? Math.max(typed, swell) : 0;
    points.current.geometry.setDrawRange(0, fromScene === 'name' && toScene === 'name' ? budget.name : count);
    if (motion && !store.booting) invalidate();
  });
  if (!letters) return null;
  return (
    <>
      <points ref={points} name="story-particles" frustumCulled={false}>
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
          args={[parameters]}
          vertexShader={storyVertex}
          fragmentShader={storyFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
      {cloud?.still && <PortraitStill still={cloud.still} shared={uniforms} />}
    </>
  );
}

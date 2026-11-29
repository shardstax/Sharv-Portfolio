import { useEffect, useMemo, type RefObject } from 'react';
import { useThree } from '@react-three/fiber';
import { AdditiveBlending, Points, ShaderMaterial, type IUniform } from 'three';
import type { StoryScene } from '../story';
import { storyFragment, storyVertex } from '../shaders/story';

/** Breathing room between compiles, so the graphics driver is never asked for many at once. */
const COMPILE_GAP_MS = 180;

/**
 * One small particle program per hand-over between neighbouring chapters, all sharing one set of
 * uniforms; a chapter at rest is drawn by the program that hands it over to the next. Small
 * programs compile quickly everywhere, where one holding the whole story can stall a driver long
 * enough for the system to reset the graphics context (Direct3D on integrated GPUs).
 */
export function useStoryPrograms(
  chapters: readonly { scene: StoryScene }[],
  uniforms: Record<string, IUniform>,
) {
  const programs = useMemo(() => {
    const byPair = new Map<string, ShaderMaterial>();
    const steps = Math.max(1, chapters.length - 1);
    return Array.from({ length: steps }, (_, i) => {
      const from = chapters[i]?.scene ?? 'name';
      const to = chapters[i + 1]?.scene ?? from;
      const key = `${from}>${to}`;
      let program = byPair.get(key);
      if (!program) {
        program = new ShaderMaterial({
          uniforms,
          vertexShader: storyVertex([from, to]),
          fragmentShader: storyFragment,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        });
        byPair.set(key, program);
      }
      return program;
    });
  }, [chapters, uniforms]);

  useEffect(() => () => new Set(programs).forEach((program) => program.dispose()), [programs]);
  return programs;
}

/** The program for the chapter at `index` and its hand-over to the next one. */
export const programAt = (programs: ShaderMaterial[], index: number) =>
  programs[Math.max(0, Math.min(programs.length - 1, index))];

/**
 * Compiles every program against the live geometry, one at a time and nearest chapters first,
 * while the entrance is still on screen, so scrolling never waits on a compile.
 */
export function usePrecompile(programs: ShaderMaterial[], points: RefObject<Points | null>, ready: boolean) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    const geometry = points.current?.geometry;
    if (!ready || !geometry) return;
    let cancelled = false;
    const queue = [...new Set(programs)];
    const next = async () => {
      const program = queue.shift();
      if (!program || cancelled) return;
      await gl.compileAsync(new Points(geometry, program), camera).catch(() => {});
      if (!cancelled) window.setTimeout(next, COMPILE_GAP_MS);
    };
    void next();
    return () => {
      cancelled = true;
    };
  }, [gl, camera, programs, points, ready]);
}

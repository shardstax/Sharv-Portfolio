import type { SceneContext, StoryScenePlugin } from './plugin';
import type { StoryScene } from '../../story';

/** Texels per row of the target texture; each scene's block is as many rows as its particles need. */
export const TARGET_WIDTH = 1024;

/** A small deterministic generator, so a scene keeps its shape across visits and reloads. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const seedOf = (text: string) =>
  Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);

/**
 * Every scene's targets in one float texture: one block of rows per scene, particle `i` of a
 * block at column `i % TARGET_WIDTH`, row `block * rows + floor(i / TARGET_WIDTH)`.
 */
export function buildSceneTargets(
  plugins: readonly StoryScenePlugin[],
  count: number,
  context: SceneContext,
) {
  const rows = Math.max(1, Math.ceil(count / TARGET_WIDTH));
  const block = rows * TARGET_WIDTH * 4;
  const data = new Float32Array(block * Math.max(1, plugins.length));
  plugins.forEach((plugin, index) => {
    const targets = plugin.build(count, seededRandom(seedOf(plugin.scene)), context);
    if (targets.length !== count * 4)
      throw new Error(`The ${plugin.scene} scene built the wrong number of targets`);
    data.set(targets, index * block);
  });
  return {
    data,
    rows,
    height: rows * Math.max(1, plugins.length),
    blocks: new Map<StoryScene, number>(plugins.map((plugin, index) => [plugin.scene, index])),
  };
}

import type { StoryScene } from '../../story';

/** What the page knows that a scene may label or count. */
export type SceneContext = {
  projects: { slug: string; title: string }[];
  skills: string[];
  tags: string[];
};

/** The scenes drawn from targets in the scene box; the name and the face have their own layouts. */
export type PluginScene = Exclude<StoryScene, 'name' | 'face'>;

export const isPluginScene = (scene: StoryScene): scene is PluginScene =>
  scene !== 'name' && scene !== 'face';

/**
 * A chapter's particle form. `build` places every particle once, in unit space: a 1 x 1 box
 * centred on 0 with z in -0.5..0.5; `w` is free for the scene's own use. `glsl` defines
 * `Sample <scene>Scene(vec4 d, vec3 seed)`, where `d` is that particle's built target, and returns
 * the particle in the same unit space. It may read uTime, uMotion, uSceneTime (seconds since the
 * chapter arrived), uThrough (0..1 through the chapter's hold), uPointerScene (the pointer in unit
 * space), uAccent, uSecondary and uSurge, and call hash(float) and flow(vec3).
 */
export type StoryScenePlugin = {
  scene: PluginScene;
  build(count: number, random: () => number, context: SceneContext): Float32Array;
  glsl: string;
};

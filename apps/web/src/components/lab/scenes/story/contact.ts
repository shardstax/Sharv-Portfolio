import type { StoryScenePlugin } from './plugin';

const STRANDS = 6;

/** A signal of braided strands that swells through the chapter and surges as the visitor types. */
export const contact: StoryScenePlugin = {
  scene: 'contact',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const strand = i % STRANDS;
      const spread = (random() - 0.5) * (i % 7 === 0 ? 0.17 : 0.045);
      targets.set([random() - 0.5, spread, (random() - 0.5) * 0.02, strand], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample contactScene(vec4 d, vec3 seed) {
  float x = d.x*2., strand = d.w*1.0472;
  float envelope = 1.-smoothstep(0.2,1.,abs(x));
  float phase = x*8.6-uTime*1.15;
  float signal = 0.68*sin(phase+strand)+0.32*sin(phase*1.81+strand*0.63);
  float amplitude = 0.1*(1.+uSurge*1.45)*(0.45+0.55*envelope);
  vec3 p = vec3(d.x,amplitude*(signal+d.y),d.z);
  return Sample(p,mix(uSecondary,vec3(1.13),0.34+0.5*uSurge),
    (0.035+0.3*envelope)*(0.8+0.2*sin(phase+strand))*0.5,1.22+seed.x*0.72);
}
`,
};

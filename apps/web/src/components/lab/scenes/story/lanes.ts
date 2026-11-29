import type { StoryScenePlugin } from './plugin';

const LANES = 9;
const PACKETS = 8;
/** Particles of the lane lines keep their lane in w; moving packets keep 10 + their lane. */
const MOVER_BASE = 10;

const laneY = (lane: number) => 0.4 - (0.8 * lane) / (LANES - 1);

/** Parallel lanes with packets streaming along each, alternate lanes in opposite directions. */
export const lanes: StoryScenePlugin = {
  scene: 'lanes',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const lane = Math.floor(random() * LANES);
      const z = (random() - 0.5) * 0.01;
      if (random() < 0.6) {
        targets.set([random() - 0.5, laneY(lane) + (random() - 0.5) * 0.004, z, lane], i * 4);
      } else {
        const packet = Math.floor(random() * PACKETS);
        const x = packet / PACKETS - 0.5 + random() * 0.035;
        targets.set([x, laneY(lane) + (random() - 0.5) * 0.012, z, MOVER_BASE + lane], i * 4);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample lanesScene(vec4 d, vec3 seed) {
  if (d.w < ${MOVER_BASE}.) {
    float edge = 1.-smoothstep(0.42,0.5,abs(d.x));
    return Sample(d.xyz,mix(uAccent,vec3(0.85,0.92,1.05),0.5),0.03*edge,1.+0.4*seed.x);
  }
  float lane = d.w-${MOVER_BASE}.;
  float direction = mod(lane,2.) < 0.5 ? 1. : -1.;
  float speed = 0.05+0.04*hash(lane+3.);
  vec3 p = d.xyz;
  p.x = fract(p.x+0.5+uTime*speed*direction)-0.5;
  float edge = 1.-smoothstep(0.4,0.5,abs(p.x));
  return Sample(p,mix(uSecondary,vec3(1.15),0.45),0.13*edge,1.2+0.5*seed.x);
}
`,
};

import type { StoryScenePlugin } from './plugin';

const GROUPS = 3;
const PER_GROUP = 4;
export const LANE_COUNT = GROUPS * PER_GROUP;
const TAU = 6.28318;
/** The lane the eye is invited to follow. */
const ROUTE = 5;

/** Particle roles, kept in w above the lane number. */
const RAIL = 0;
const MOVER = 1;
const DUST = 2;
const KIND_STRIDE = 16;
const PACKETS = 8;

/** Where a bundle of lanes runs: its centre line and half width at x. */
const bundleCenter = (group: number, x: number) =>
  (1 - group) * 0.3 + 0.06 * Math.sin(TAU * 0.9 * x + 2.1 * group);
const bundleRadius = (group: number, x: number) =>
  0.048 + 0.027 * Math.sin(TAU * 1.3 * x + 1.7 * group + 0.8);

/**
 * The height of a lane at x. Three bundles of four lanes swell and pinch as they run, so lanes
 * merge toward each other and split apart again without ever touching.
 */
export function laneY(lane: number, x: number) {
  const group = Math.floor(lane / PER_GROUP);
  const spread = ((lane % PER_GROUP) - (PER_GROUP - 1) / 2) / ((PER_GROUP - 1) / 2);
  return bundleCenter(group, x) + spread * bundleRadius(group, x);
}

/** Streams of particles flowing left to right along woven lanes; scrolling pushes them along. */
export const lanes: StoryScenePlugin = {
  scene: 'lanes',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const lane = Math.floor(random() * LANE_COUNT);
      const z = (random() - 0.5) * 0.01;
      const role = random();
      // d.x is where along the lane the particle starts; d.y is its offset from the lane's line.
      if (role < 0.3) {
        targets.set([random() - 0.5, (random() - 0.5) * 0.004, z, lane + RAIL * KIND_STRIDE], i * 4);
      } else if (role < 0.82) {
        const along = random() < 0.7 ? (Math.floor(random() * PACKETS) + random() * 0.6) / PACKETS : random();
        targets.set([along - 0.5, (random() - 0.5) * 0.008, z, lane + MOVER * KIND_STRIDE], i * 4);
      } else {
        targets.set([random() - 0.5, (random() - 0.5) * 0.06, z, lane + DUST * KIND_STRIDE], i * 4);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
vec2 lanesBundle(float group, float x) {
  float center = (1.-group)*0.3+0.06*sin(${TAU}*0.9*x+2.1*group);
  float radius = 0.048+0.027*sin(${TAU}*1.3*x+1.7*group+0.8);
  return vec2(center,radius);
}

Sample lanesScene(vec4 d, vec3 seed) {
  float kind = floor(d.w/${KIND_STRIDE}.);
  float lane = d.w-kind*${KIND_STRIDE}.;
  float group = floor(lane/${PER_GROUP}.);
  float spread = (mod(lane,${PER_GROUP}.)-1.5)/1.5;
  float speed = (0.05+0.04*hash(lane+3.))*(kind > 1.5 ? 0.35 : 1.);
  // Scrolling adds a push on top of the steady drift, so the flow quickens as the visitor moves on.
  float travel = (kind > 0.5 && uMotion > 0.5) ? speed*(uSceneTime+8.*uThrough) : 0.;
  float x = fract(d.x+0.5+travel)-0.5;
  vec2 bundle = lanesBundle(group,x);
  vec3 p = vec3(x,bundle.x+spread*bundle.y+d.y,d.z);
  float edge = 1.-smoothstep(0.4,0.5,abs(x));
  float drawn = uMotion > 0.5 ? smoothstep(0.,1.,uSceneTime*0.9-(x+0.5)*1.4) : 1.;
  vec2 toPointer = p.xy-uPointerScene;
  float near = 1.+0.8*exp(-dot(toPointer,toPointer)*60.);
  vec3 cool = vec3(0.85,0.92,1.05);
  if (kind < 0.5) {
    return Sample(p,mix(cool,uAccent,0.35),0.028*edge*drawn*near,1.+0.4*seed.x);
  }
  if (kind > 1.5) {
    return Sample(p,cool,0.018*edge*drawn,0.9+0.3*seed.x);
  }
  float share = uMotion > 0.5 ? 0.55+0.45*uThrough : 1.;
  float shown = 1.-smoothstep(share-0.06,share,seed.z);
  bool route = abs(lane-${ROUTE}.) < 0.5;
  vec3 light = route ? mix(uAccent,vec3(1.2),0.3) : mix(uSecondary,vec3(1.15),0.5);
  return Sample(p,light,(route ? 0.2 : 0.12)*edge*drawn*shown*near,1.15+0.5*seed.x);
}
`,
};

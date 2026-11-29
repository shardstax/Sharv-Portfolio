import type { StoryScenePlugin } from './plugin';

const COLUMNS = 22;
const ROWS = 13;
const SPREAD = { x: 1, y: 0.64 };
/** Loose dust keeps -1 in w; the other particles keep the light they gather around. */
const DUST = -1;

/** A wide field of lights that switch on outward from the centre, then twinkle. */
export const lights: StoryScenePlugin = {
  scene: 'lights',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const z = (random() - 0.5) * 0.3;
      if (random() < 0.15) {
        targets.set([(random() - 0.5) * SPREAD.x, (random() - 0.5) * SPREAD.y, z, DUST], i * 4);
        continue;
      }
      const light = Math.floor(random() * COLUMNS * ROWS);
      const column = light % COLUMNS,
        row = Math.floor(light / COLUMNS);
      // Lights sit on a jittered grid, so the field reads as scattered, not ruled.
      const jitter = ((light * 2654435761) >>> 0) / 4294967296;
      const x = ((column + 0.5 + (jitter - 0.5) * 0.6) / COLUMNS - 0.5) * SPREAD.x;
      const y = ((row + 0.5 + (((jitter * 7) % 1) - 0.5) * 0.6) / ROWS - 0.5) * SPREAD.y;
      const angle = random() * Math.PI * 2,
        radius = 0.006 * Math.sqrt(random());
      targets.set([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z, light], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample lightsScene(vec4 d, vec3 seed) {
  if (d.w < 0.) return Sample(d.xyz,vec3(0.75,0.82,1.),0.012,1.+0.5*seed.x);
  float on = smoothstep(0.,0.12,uSceneTime*0.35-length(d.xy));
  float twinkle = 0.5+0.5*sin(uTime*(0.7+1.3*hash(d.w))+6.28*hash(d.w*3.1));
  vec3 color = mix(uAccent,vec3(1.15,1.08,0.95),0.3+0.5*twinkle);
  return Sample(d.xyz,color,(0.03+0.12*on)*(0.6+0.4*twinkle),1.1+0.5*seed.x);
}
`,
};

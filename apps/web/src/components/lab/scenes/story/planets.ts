import type { StoryScenePlugin } from './plugin';

const PLANETS = 5;
const ORBIT = 0.42;
const RADIUS = 0.055;
/** Ring particles keep -1 in w; planet particles their planet, with their offset from its centre. */
const RING = -1;

/** Five small planets travelling slowly around one tilted ring. */
export const planets: StoryScenePlugin = {
  scene: 'planets',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      if (random() < 0.3) {
        const angle = random() * Math.PI * 2;
        targets.set(
          [Math.cos(angle) * ORBIT, Math.sin(angle) * ORBIT * 0.32, Math.sin(angle) * 0.2, RING],
          i * 4,
        );
        continue;
      }
      const z = random() * 2 - 1,
        angle = random() * Math.PI * 2,
        ring = Math.sqrt(1 - z * z);
      const planet = Math.floor(random() * PLANETS);
      targets.set(
        [Math.cos(angle) * ring * RADIUS, Math.sin(angle) * ring * RADIUS, z * RADIUS, planet],
        i * 4,
      );
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample planetsScene(vec4 d, vec3 seed) {
  if (d.w < 0.) return Sample(d.xyz,mix(uAccent,vec3(0.9),0.3),0.035,1.+0.4*seed.x);
  float angle = d.w*6.28318/${PLANETS}.+uTime*0.12;
  vec3 centre = vec3(cos(angle)*${ORBIT},sin(angle)*${ORBIT}*0.32,sin(angle)*0.2);
  float light = 0.45+0.55*max(0.,dot(normalize(d.xyz+vec3(0.0001)),normalize(vec3(-0.5,0.6,0.6))));
  vec3 color = mix(uSecondary,vec3(1.1),0.35)*light;
  return Sample(centre+d.xyz,color,0.12,1.2+0.6*seed.x);
}
`,
};

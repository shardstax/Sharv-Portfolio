import type { StoryScenePlugin } from './plugin';

const NODES = [
  [-0.38, 0.2],
  [0, 0.36],
  [0.38, 0.16],
  [-0.2, -0.32],
  [0.26, -0.3],
];
const LINKS = [
  [0, 1],
  [1, 2],
  [2, 4],
  [4, 3],
  [3, 0],
  [1, 3],
  [1, 4],
];
/** Node particles keep 10 + their node in w; link particles keep their link plus how far along it. */
const NODE_BASE = 10;

/** Five services joined by links, with requests travelling along every link. */
export const system: StoryScenePlugin = {
  scene: 'system',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      if (random() < 0.45) {
        const node = Math.floor(random() * NODES.length);
        const angle = random() * Math.PI * 2,
          radius = 0.06 * (random() < 0.7 ? 1 : Math.sqrt(random()));
        const [x, y] = NODES[node];
        targets.set(
          [
            x + Math.cos(angle) * radius,
            y + Math.sin(angle) * radius,
            (random() - 0.5) * 0.03,
            NODE_BASE + node,
          ],
          i * 4,
        );
      } else {
        const link = Math.floor(random() * LINKS.length),
          t = random();
        const [a, b] = LINKS[link].map((node) => NODES[node]);
        targets.set(
          [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (random() - 0.5) * 0.01, link + t * 0.999],
          i * 4,
        );
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample systemScene(vec4 d, vec3 seed) {
  if (d.w >= ${NODE_BASE}.) {
    float pulse = 0.5+0.5*sin(uTime*1.8+d.w*1.7);
    return Sample(d.xyz,mix(uAccent,vec3(0.95,1.,1.15),0.4+0.3*pulse),0.07+0.04*pulse,1.2+0.6*seed.x);
  }
  float link = floor(d.w), along = fract(d.w);
  float head = 1.-smoothstep(0.,0.09,fract(along-uTime*0.35*uMotion-link*0.37));
  vec3 color = mix(uSecondary,vec3(1.15),0.3+0.5*head);
  return Sample(d.xyz,color,0.035+0.2*head,1.+0.4*seed.x+0.5*head);
}
`,
};

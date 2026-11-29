import type { StoryScenePlugin } from './plugin';

const SCREEN = { width: 0.56, height: 0.98, radius: 0.08 };
const PILL = { width: 0.36, height: 0.11, y: -0.2 };
const CORNERS = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/** A point on the outline of a rounded rectangle centred on 0, walked anticlockwise from the top. */
function roundedOutline(random: () => number, width: number, height: number, radius: number) {
  const straightX = width - 2 * radius,
    straightY = height - 2 * radius;
  const arc = (Math.PI / 2) * radius;
  let t = random() * 2 * (straightX + straightY + 2 * arc);
  for (const [sx, sy] of CORNERS) {
    const horizontal = sx === sy;
    const straight = horizontal ? straightX : straightY;
    if (t < straight) {
      const along = t - straight / 2;
      return horizontal ? [-sx * along, sy * height * 0.5] : [sx * width * 0.5, sy * along];
    }
    t -= straight;
    if (t < arc) {
      const angle = Math.atan2(sy, sx) + (t / arc - 0.5) * (Math.PI / 2);
      return [
        sx * (width / 2 - radius) + Math.cos(angle) * radius,
        sy * (height / 2 - radius) + Math.sin(angle) * radius,
      ];
    }
    t -= arc;
  }
  return [width / 2, 0];
}

/** A point inside a pill: a horizontal segment with round ends. */
function insidePill(random: () => number, width: number, height: number) {
  const reach = (width - height) / 2,
    radius = height / 2;
  for (;;) {
    const x = (random() - 0.5) * width,
      y = (random() - 0.5) * height;
    if (Math.hypot(Math.max(0, Math.abs(x) - reach), y) <= radius) return [x, y];
  }
}

/** An app screen with one button on it; the button breathes and brightens under the pointer. */
export const button: StoryScenePlugin = {
  scene: 'button',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const kind = random();
      if (kind < 0.55) {
        const [x, y] = roundedOutline(random, SCREEN.width, SCREEN.height, SCREEN.radius);
        targets.set([x, y, (random() - 0.5) * 0.01, 0], i * 4);
      } else if (kind < 0.92) {
        const [x, y] = insidePill(random, PILL.width, PILL.height);
        targets.set([x, y + PILL.y, (random() - 0.5) * 0.01, 1], i * 4);
      } else {
        const x = (random() - 0.5) * (SCREEN.width - 0.1),
          y = (random() - 0.5) * (SCREEN.height - 0.1);
        targets.set([x, y, (random() - 0.5) * 0.04, 2], i * 4);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample buttonScene(vec4 d, vec3 seed) {
  vec3 p = d.xyz;
  if (d.w > 1.5) return Sample(p,vec3(0.7,0.78,1.),0.012,1.+0.5*seed.x);
  if (d.w < 0.5) return Sample(p,mix(uAccent,vec3(0.9,0.96,1.1),0.55),0.075,1.05+0.5*seed.x);
  vec2 centre = vec2(0.,${PILL.y});
  vec2 toPointer = uPointerScene-centre;
  float hover = exp(-dot(toPointer,toPointer)*18.);
  float breath = 0.5+0.5*sin(uTime*1.6);
  p.xy = centre+(p.xy-centre)*(1.+0.035*breath*uMotion-0.05*hover);
  vec3 color = mix(uAccent,uSecondary,0.3+0.5*hover)*(1.1+0.5*hover);
  return Sample(p,color,0.06+0.03*breath+0.08*hover,1.2+0.6*seed.x);
}
`,
};

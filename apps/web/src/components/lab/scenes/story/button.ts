import type { StoryScenePlugin } from './plugin';

const SCREEN = { width: 0.56, height: 0.98, radius: 0.08 };
const PILL = { width: 0.36, height: 0.11, y: -0.2 };
const CORNERS = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/** Which part of the screen a particle belongs to, stored in the target's w. */
const PART = { screen: 0, pill: 1, ring: 2, arrow: 3, chrome: 4, content: 5, dust: 6 } as const;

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

type Segment = [x0: number, y0: number, x1: number, y1: number];

/** Faint lines of text on the screen, and the status bar and home indicator around them. */
const CONTENT_LINES: Segment[] = [
  [-0.2, 0.27, 0.06, 0.27],
  [-0.2, 0.18, 0.2, 0.18],
  [-0.2, 0.12, 0.14, 0.12],
  [-0.2, 0.06, 0.04, 0.06],
];
const CHROME_LINES: Segment[] = [
  [-0.2, 0.4, -0.1, 0.4],
  [-0.07, 0.455, 0.07, 0.455],
  [0.1, 0.4, 0.2, 0.4],
  [-0.06, -0.455, 0.06, -0.455],
];

/** The arrow inside the button: a shaft and two strokes for the head. */
const ARROW: Segment[] = [
  [-0.06, PILL.y, 0.06, PILL.y],
  [0.06, PILL.y, 0.025, PILL.y + 0.035],
  [0.06, PILL.y, 0.025, PILL.y - 0.035],
];

function onSegments(random: () => number, segments: Segment[], spread: number) {
  const [x0, y0, x1, y1] = segments[Math.floor(random() * segments.length)];
  const t = random();
  return [x0 + (x1 - x0) * t + (random() - 0.5) * spread, y0 + (y1 - y0) * t + (random() - 0.5) * spread];
}

/** An app screen with one button that breathes, then sinks as if about to be pressed. */
export const button: StoryScenePlugin = {
  scene: 'button',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    const place = (i: number, part: number, [x, y]: number[], depth = 0.01) =>
      targets.set([x, y, (random() - 0.5) * depth, part], i * 4);
    for (let i = 0; i < count; i++) {
      const kind = random();
      if (kind < 0.22) {
        place(i, PART.screen, roundedOutline(random, SCREEN.width, SCREEN.height, SCREEN.radius));
      } else if (kind < 0.58) {
        const [x, y] = insidePill(random, PILL.width, PILL.height);
        place(i, PART.pill, [x, y + PILL.y]);
      } else if (kind < 0.7) {
        const [x, y] = roundedOutline(random, PILL.width, PILL.height, PILL.height / 2);
        place(i, PART.ring, [x, y + PILL.y]);
      } else if (kind < 0.78) {
        place(i, PART.arrow, onSegments(random, ARROW, 0.006));
      } else if (kind < 0.83) {
        place(i, PART.chrome, onSegments(random, CHROME_LINES, 0.006));
      } else if (kind < 0.9) {
        place(i, PART.content, onSegments(random, CONTENT_LINES, 0.008));
      } else {
        const x = (random() - 0.5) * (SCREEN.width - 0.1),
          y = (random() - 0.5) * (SCREEN.height - 0.1);
        place(i, PART.dust, [x, y], 0.04);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample buttonScene(vec4 d, vec3 seed) {
  vec3 p = d.xyz;
  float part = d.w;
  vec3 white = vec3(0.9,0.96,1.1);
  if (part > 5.5) return Sample(p,vec3(0.7,0.78,1.),0.012,1.+0.5*seed.x);
  if (part > 4.5) return Sample(p,mix(white,uAccent,0.1),0.04,1.+0.4*seed.x);
  if (part > 3.5) return Sample(p,mix(white,uAccent,0.1),0.035,1.+0.4*seed.x);
  if (part < 0.5) return Sample(p,mix(uAccent,white,0.55),0.075,1.05+0.5*seed.x);
  bool live = uMotion > 0.5;
  vec2 centre = vec2(0.,${PILL.y});
  vec2 toPointer = uPointerScene-centre;
  float hover = live ? exp(-dot(toPointer,toPointer)*18.) : 0.;
  float breath = live ? 0.5+0.5*sin(uTime*1.6) : 0.;
  float arrival = live ? smoothstep(0.1,1.1,uSceneTime) : 1.;
  float press = live ? smoothstep(0.8,0.93,uThrough) : 0.;
  float scale = 1.+0.03*breath-0.05*hover-0.06*press;
  p.xy = centre+(p.xy-centre)*scale;
  p.z -= 0.03*press;
  float glow = 0.35+0.5*hover+0.9*press;
  vec3 tint = mix(uAccent,uSecondary,0.3+0.5*hover+0.3*press)*(1.1+0.5*hover+0.5*press);
  if (part > 2.5) {
    return Sample(p,mix(tint,vec3(1.4),0.55),(0.1+0.06*breath+0.1*press)*arrival,1.1+0.5*seed.x);
  }
  if (part > 1.5) {
    return Sample(p,mix(tint,white,0.3),(0.11+0.04*breath+0.1*press)*arrival,1.15+0.5*seed.x);
  }
  return Sample(p,tint,(0.05+0.03*breath+0.09*hover+0.07*press)*arrival*(0.7+0.3*glow),1.2+0.6*seed.x);
}
`,
};

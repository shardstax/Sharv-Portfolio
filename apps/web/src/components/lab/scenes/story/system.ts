import type { StoryScenePlugin } from './plugin';

/** The services of the diagram in scene-box space, so the stage can place labels beside them. */
export const SYSTEM_NODES = [
  { name: 'client', x: -0.38, y: 0, scale: 0.9 },
  { name: 'api', x: -0.08, y: 0, scale: 1.25 },
  { name: 'cache', x: 0.2, y: 0.32, scale: 1 },
  { name: 'database', x: 0.3, y: 0, scale: 1.1 },
  { name: 'queue', x: 0.14, y: -0.32, scale: 1 },
  { name: 'worker', x: 0.4, y: -0.32, scale: 0.9 },
] as const;

const NODE = Object.fromEntries(SYSTEM_NODES.map(({ name }, index) => [name, index])) as Record<
  (typeof SYSTEM_NODES)[number]['name'],
  number
>;

/** Every connection drawn as a line; requests travel along these in both directions. */
const LINKS = [
  [NODE.client, NODE.api],
  [NODE.api, NODE.cache],
  [NODE.api, NODE.database],
  [NODE.api, NODE.queue],
  [NODE.queue, NODE.worker],
  [NODE.worker, NODE.database],
];

/** One request cycle: the client calls the API, which fans out, then the answers return. */
const PERIOD = 6.4;
const LEG_SECONDS = 0.9;
const LEGS = [
  { from: NODE.client, to: NODE.api, start: 0 },
  { from: NODE.api, to: NODE.cache, start: 0.9 },
  { from: NODE.api, to: NODE.database, start: 0.9 },
  { from: NODE.api, to: NODE.queue, start: 0.9 },
  { from: NODE.queue, to: NODE.worker, start: 1.9 },
  { from: NODE.worker, to: NODE.database, start: 2.9 },
  { from: NODE.cache, to: NODE.api, start: 2 },
  { from: NODE.database, to: NODE.api, start: 3.9 },
  { from: NODE.api, to: NODE.client, start: 4.9 },
];
/** Legs from here on carry an answer back rather than a request, and take the secondary colour. */
const FIRST_ANSWER_LEG = 6;

/** The w of a particle says what it is: a link is 0..99, a node outline 100.., its fill 120.., a packet 200.. */
const LINK_BASE = 0;
const OUTLINE_BASE = 100;
const FILL_OFFSET = 20;
const PACKET_BASE = 200;
const DUST = -1;

const share = { outline: 0.28, fill: 0.08, link: 0.2, packet: 0.34 };
const BOX = { x: 0.075, y: 0.055 };

const glslNumber = (value: number) => (Number.isInteger(value) ? `${value}.` : String(value));

const nodePositionGlsl = SYSTEM_NODES.map(
  ({ x, y }, index) => `  if (n < ${index}.5) return vec2(${glslNumber(x)},${glslNumber(y)});`,
).join('\n');

const legGlsl = LEGS.map(
  ({ from, to, start }, index) =>
    `  if (leg < ${index}.5) return vec3(${from}.,${to}.,${glslNumber(start)});`,
).join('\n');

/** A node glows for a moment after each request that reaches it, wrapping with the cycle. */
const pulseGlsl = SYSTEM_NODES.map((_, node) => {
  const terms = LEGS.filter(({ to }) => to === node).map(
    ({ start }) =>
      `exp(-mod(tt-${glslNumber(start + LEG_SECONDS)}+${glslNumber(PERIOD)},${glslNumber(PERIOD)})*2.2)`,
  );
  return `  if (n < ${node}.5) return ${terms.join('+')};`;
}).join('\n');

/** A superellipse is a rounded box: this is a point of its outline, from an angle. */
function boxPoint(angle: number, scale: number) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return [
    Math.sign(cos) * Math.sqrt(Math.abs(cos)) * BOX.x * scale,
    Math.sign(sin) * Math.sqrt(Math.abs(sin)) * BOX.y * scale,
  ];
}

/** Six services joined by links; requests fan out from the API and the answers come back. */
export const system: StoryScenePlugin = {
  scene: 'system',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    const put = (i: number, x: number, y: number, z: number, w: number) => targets.set([x, y, z, w], i * 4);
    for (let i = 0; i < count; i++) {
      const kind = random();
      const depth = (random() - 0.5) * 0.02;
      if (kind < share.outline) {
        const node = Math.floor(random() * SYSTEM_NODES.length);
        const { x, y, scale } = SYSTEM_NODES[node];
        const [dx, dy] = boxPoint(random() * Math.PI * 2, scale);
        put(i, x + dx, y + dy, depth, OUTLINE_BASE + node);
      } else if (kind < share.outline + share.fill) {
        const node = Math.floor(random() * SYSTEM_NODES.length);
        const { x, y, scale } = SYSTEM_NODES[node];
        put(
          i,
          x + (random() - 0.5) * 1.7 * BOX.x * scale,
          y + (random() - 0.5) * 1.7 * BOX.y * scale,
          depth,
          OUTLINE_BASE + FILL_OFFSET + node,
        );
      } else if (kind < share.outline + share.fill + share.link) {
        const link = Math.floor(random() * LINKS.length);
        const along = random();
        const [a, b] = LINKS[link].map((node) => SYSTEM_NODES[node]);
        put(
          i,
          a.x + (b.x - a.x) * along,
          a.y + (b.y - a.y) * along,
          depth * 0.5,
          LINK_BASE + link + along * 0.99,
        );
      } else if (kind < share.outline + share.fill + share.link + share.packet) {
        // A packet rests on its leg's line until a request passes, so the lines stay drawn.
        const leg = Math.floor(random() * LEGS.length);
        const offset = random();
        const along = random();
        const from = SYSTEM_NODES[LEGS[leg].from],
          to = SYSTEM_NODES[LEGS[leg].to];
        put(
          i,
          from.x + (to.x - from.x) * along,
          from.y + (to.y - from.y) * along,
          depth * 0.5,
          PACKET_BASE + leg + offset * 0.99,
        );
      } else {
        put(i, (random() - 0.5) * 0.9, (random() - 0.5) * 0.8, depth * 4, DUST);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
vec2 systemNode(float n) {
${nodePositionGlsl}
  return vec2(0.);
}
vec3 systemLeg(float leg) {
${legGlsl}
  return vec3(0.);
}
float systemPulse(float n, float tt) {
${pulseGlsl}
  return 0.;
}
Sample systemScene(vec4 d, vec3 seed) {
  float live = step(0.5,uMotion);
  float intro = mix(1.,smoothstep(0.,1.6,uSceneTime),live);
  // Half the requests run half a cycle behind, so something is always on its way.
  float tt = mod(uSceneTime*live+step(0.5,seed.z)*${glslNumber(PERIOD / 2)},${glslNumber(PERIOD)});
  vec3 cool = vec3(0.86,0.95,1.1);
  float w = d.w;
  if (w < 0.) {
    float twinkle = 0.6+0.4*sin(uTime*0.7+seed.x*40.);
    return Sample(d.xyz,cool,0.022*twinkle*intro,1.);
  }
  if (w < ${OUTLINE_BASE}.) {
    float lift = 0.5+0.5*sin(uTime*0.9+w*2.+seed.x*6.);
    vec3 line = mix(uSecondary,cool,0.55);
    return Sample(d.xyz,line,(0.032+0.012*lift*live)*intro,1.);
  }
  if (w < ${PACKET_BASE}.) {
    float n = floor(w-${OUTLINE_BASE}.);
    bool fill = n >= ${FILL_OFFSET}.;
    n = fill ? n-${FILL_OFFSET}. : n;
    vec2 centre = systemNode(n);
    float pulse = live > 0.5 ? clamp(systemPulse(n,tt)+0.7*systemPulse(n,mod(tt+${glslNumber(PERIOD / 2)},${glslNumber(PERIOD)})),0.,1.5) : 0.35;
    vec2 toPointer = uPointerScene-centre;
    pulse += 0.6*exp(-dot(toPointer,toPointer)*60.)*uMotion;
    vec2 p = centre+(d.xy-centre)*(1.+0.08*pulse);
    vec3 light = mix(cool,uAccent,clamp(pulse,0.,1.)*0.75);
    float alpha = fill ? 0.014+0.03*pulse : 0.085+0.14*pulse;
    return Sample(vec3(p,d.z),light,alpha*intro,fill ? 1. : 1.3+0.5*pulse);
  }
  float legIndex = floor(w-${PACKET_BASE}.);
  float offset = fract(w-${PACKET_BASE}.)*1.0101;
  vec3 leg = systemLeg(legIndex);
  vec2 from = systemNode(leg.x), to = systemNode(leg.y);
  // The head of a request leads; the rest trail it in a short stream.
  float u = (tt-leg.z)/${glslNumber(LEG_SECONDS)} - offset*0.25;
  float busy = live*step(seed.x,0.3+0.7*uThrough)*step(0.,u)*step(u,1.);
  float e = clamp(u,0.,1.);
  e = e*e*e*(e*(6.*e-15.)+10.);
  vec2 side = normalize(to-from+0.0001);
  vec2 p = mix(from,to,e)+vec2(-side.y,side.x)*(seed.y-0.5)*0.012;
  vec2 position = mix(d.xy,p,busy);
  bool answer = legIndex > ${FIRST_ANSWER_LEG - 1}.5;
  vec3 light = mix(cool,answer ? uSecondary : uAccent,0.7+0.3*(1.-offset));
  light = mix(cool,light+0.25,busy);
  float edge = sin(3.14159*clamp(u,0.,1.));
  float alpha = mix(0.03,(0.12+0.22*(1.-offset))*sqrt(edge),busy);
  return Sample(vec3(position,d.z),light,alpha*intro,mix(1.,1.2+0.9*(1.-offset),busy));
}
`,
};

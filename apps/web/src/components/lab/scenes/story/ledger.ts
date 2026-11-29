import type { StoryScenePlugin } from './plugin';

const COLUMN_SPACING = 0.31;
const COLUMN_WIDTH = 0.2;
const FRAME_WIDTH = 0.22;
const BASE = -0.42;
const HEIGHT = 0.8;
const ROWS = 40;
const BALANCE_Y = 0.46;
/** How much of the fill a particle spends falling before it lands. */
const FALL_WINDOW = 0.22;
/** Seconds the columns take to fill by themselves, before scrolling pushes them further. */
const FILL_SECONDS = 9;

/** The w of a particle: fill carries column * 2 + stray (0..5), then the frame, the balance line, dust. */
const FRAME = 100;
const BALANCE = 200;
const DUST = 300;

const glslNumber = (value: number) => (Number.isInteger(value) ? `${value}.` : String(value));

const share = { fill: 0.7, frame: 0.09, balance: 0.08, stray: 0.05 };

/**
 * Three columns fill row by row with particles that drop from one mixed stream and sort into their
 * own column, while the balance line above stays level. A few strays head for the wrong column and
 * are corrected on the way down.
 */
export const ledger: StoryScenePlugin = {
  scene: 'ledger',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    const put = (i: number, x: number, y: number, z: number, w: number) => targets.set([x, y, z, w], i * 4);
    for (let i = 0; i < count; i++) {
      const kind = random();
      const depth = (random() - 0.5) * 0.02;
      const column = Math.floor(random() * 3);
      const centre = (column - 1) * COLUMN_SPACING;
      if (kind < share.fill) {
        // Rows are quantised, so a full column reads as ruled lines of figures.
        const row = Math.floor(random() * ROWS);
        const stray = random() < share.stray ? 1 : 0;
        put(
          i,
          centre + (random() - 0.5) * COLUMN_WIDTH,
          BASE + ((row + 0.5) / ROWS) * HEIGHT + (random() - 0.5) * 0.003,
          depth,
          column * 2 + stray,
        );
      } else if (kind < share.fill + share.frame) {
        // Two uprights and a base per column.
        const part = Math.floor(random() * 3);
        const along = random();
        if (part === 2) put(i, centre + (along - 0.5) * FRAME_WIDTH, BASE - 0.02, depth, FRAME);
        else put(i, centre + (part - 0.5) * FRAME_WIDTH, BASE - 0.02 + along * (HEIGHT + 0.06), depth, FRAME);
      } else if (kind < share.fill + share.frame + share.balance) {
        put(i, (random() - 0.5) * 0.92, BALANCE_Y + (random() - 0.5) * 0.004, depth, BALANCE);
      } else {
        put(i, (random() - 0.5) * 0.9, (random() - 0.5) * 0.9, depth * 4, DUST);
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample ledgerScene(vec4 d, vec3 seed) {
  float live = step(0.5,uMotion);
  vec3 cool = vec3(0.86,0.95,1.1);
  float w = d.w;
  if (w >= ${DUST}.) {
    float twinkle = 0.6+0.4*sin(uTime*0.6+seed.x*40.);
    return Sample(d.xyz,cool,0.02*twinkle,1.);
  }
  if (w >= ${BALANCE}.) {
    // The line never moves; only a soft glint runs along it.
    float apart = d.x-(fract(uTime*0.07)*1.2-0.6);
    float glint = exp(-apart*apart*180.)*live;
    return Sample(d.xyz,mix(uAccent,vec3(1.),0.5+0.4*glint),0.1+0.2*glint,1.1+0.4*glint);
  }
  if (w >= ${FRAME}.) return Sample(d.xyz,mix(uSecondary,cool,0.6),0.05,1.);

  float column = floor(w*0.5), stray = mod(w,2.);
  float rank = (d.y-(${glslNumber(BASE)}))/${HEIGHT};
  float fill = mix(1.,max(clamp(uSceneTime/${glslNumber(FILL_SECONDS)},0.,1.),uThrough),live);
  // Filling eases out, and the fall of each particle ends exactly as the level reaches its row.
  float level = (1.-pow(1.-fill,2.))*(1.+${glslNumber(FALL_WINDOW)});
  float s = clamp((level-rank)/${glslNumber(FALL_WINDOW)}+1.,0.,1.);
  float drop = s*s;
  float source = (seed.y-0.5)*0.14;
  float wrong = column > 1.5 ? -${glslNumber(COLUMN_SPACING)} : ${glslNumber(COLUMN_SPACING)};
  float home = d.x;
  // A stray first follows the wrong column, then is turned back before it lands.
  float x = mix(source,home+stray*wrong*(1.-smoothstep(0.55,0.88,drop)),smoothstep(0.05,0.75,drop));
  float y = mix(${glslNumber(BALANCE_Y - 0.04)}-0.07*seed.z,d.y,drop);
  float landed = step(1.,s);
  float fresh = (1.-smoothstep(0.,0.06,level-rank))*landed*live;
  float correcting = stray*smoothstep(0.35,0.6,drop)*(1.-smoothstep(0.7,0.95,drop))*(1.-landed);

  // Once full, a few strays lean toward a neighbour and settle back.
  float cycle = fract(uTime/9.+seed.z)*live*step(0.999,fill);
  float lean = stray*step(cycle,0.18)*sin(3.14159*cycle/0.18);
  x += wrong*0.4*lean*step(0.001,cycle);
  correcting = max(correcting,lean);

  float beside = uPointerScene.x-(column-1.)*${glslNumber(COLUMN_SPACING)};
  float hover = exp(-beside*beside*40.)*uMotion*landed;
  float sheen = pow(0.5+0.5*sin(rank*16.-uTime*1.1*live),8.)*landed;
  vec3 light = mix(cool,uAccent,0.25+0.55*fresh+0.2*sheen);
  light = mix(light,uSecondary+0.3,correcting);
  float falling = 1.-landed;
  float alpha = mix(0.008,0.085,smoothstep(0.,0.15,s))*(1.-0.4*landed)+0.05*landed;
  alpha += 0.2*fresh+0.05*sheen+0.04*hover+0.2*correcting;
  float size = 1.+0.5*fresh+0.16*falling+0.5*correcting;
  return Sample(vec3(x,y,d.z),light,alpha,size);
}
`,
};

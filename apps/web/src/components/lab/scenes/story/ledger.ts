import type { StoryScenePlugin } from './plugin';

const COLUMNS = [-0.34, 0, 0.34];
const COLUMN_WIDTH = 0.26;
const ENTRIES = 11;
/** The rule under the headings and the double rule above the total come after the entries. */
const RULES = { head: ENTRIES, total: ENTRIES + 1 };

function rowY(row: number) {
  if (row === RULES.head) return 0.44;
  if (row === RULES.total) return -0.42;
  return 0.36 - row * 0.068;
}

/** Three columns of entries that light up in turn, closed by a total that always balances. */
export const ledger: StoryScenePlugin = {
  scene: 'ledger',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const column = Math.floor(random() * COLUMNS.length);
      const row = Math.floor(random() * (ENTRIES + 2));
      // Figures are right-aligned, so entries of different lengths share a right edge.
      const length = row >= ENTRIES ? 1 : 0.45 + (0.5 * ((row * 7 + column * 3) % 5)) / 4;
      const x = COLUMNS[column] + COLUMN_WIDTH * (0.5 - length * random());
      const double = row === RULES.total && random() < 0.5 ? 0.014 : 0;
      const y = rowY(row) + double + (random() - 0.5) * 0.008;
      targets.set([x, y, (random() - 0.5) * 0.01, column * 16 + row], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample ledgerScene(vec4 d, vec3 seed) {
  float column = floor(d.w/16.), row = mod(d.w,16.);
  if (row > ${ENTRIES}.5) {
    float settle = 0.6+0.4*smoothstep(0.,1.,uThrough+0.5);
    return Sample(d.xyz,mix(uSecondary,vec3(1.1),0.4)*settle,0.09,1.2+0.5*seed.x);
  }
  if (row > ${ENTRIES - 1}.5) return Sample(d.xyz,mix(uAccent,vec3(1.),0.5),0.05,1.05+0.5*seed.x);
  float shimmer = 0.5+0.5*sin(uTime*1.4-row*0.6-column*1.3);
  vec3 color = mix(uAccent,vec3(0.9,0.96,1.1),0.35+0.4*shimmer);
  return Sample(d.xyz,color,0.05+0.06*shimmer,1.05+0.5*seed.x);
}
`,
};

import type { StoryScenePlugin } from './plugin';

const SIDE = 4;
const PITCH = 0.24;
const HALF = 0.1;
const FRAME = 0.485;
const PIXEL = 0.0125;
const GAP = SIDE * SIDE - 1;

/**
 * Which part of the board a particle belongs to. The target's w packs four small whole numbers:
 * `tile + 16 * part + 256 * shuffledCell + 4096 * turn`, where shuffledCell is where the tile sits
 * after the shuffle and turn is its place in the solve order.
 */
const PART = { outline: 0, fill: 1, digit: 2, gap: 3, frame: 4 } as const;

/** 3 x 5 bitmaps of 0 to 9, one string of rows per digit. */
const FONT = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001010010010',
  '111101111101111',
  '111101111001111',
];

/** The lit pixels of every tile's number, as pixel offsets from the middle of the tile. */
const numberPixels = (tile: number) => {
  const digits = String(tile + 1).split('');
  const width = digits.length * 4 - 1;
  const pixels: [number, number][] = [];
  digits.forEach((digit, index) => {
    for (let at = 0; at < 15; at++) {
      if (FONT[Number(digit)][at] !== '1') continue;
      pixels.push([index * 4 + (at % 3) - width / 2 + 0.5, 2 - Math.floor(at / 3)]);
    }
  });
  return pixels;
};

const cellCentre = (cell: number): [number, number] => [
  ((cell % SIDE) - 1.5) * PITCH,
  (1.5 - Math.floor(cell / SIDE)) * PITCH,
];

/** A point on the outline of a square of half-size `half`, nudged a hair inwards. */
function squareEdge(random: () => number, half: number) {
  const along = (random() * 2 - 1) * half,
    inset = random() * 0.004;
  const edge = Math.floor(random() * 4);
  const side = (edge % 2 ? 1 : -1) * (half - inset);
  return edge < 2 ? [side, along] : [along, side];
}

/** One tile sliding from a cell into the gap, which then sits where the tile was. */
export type SlideMove = { tile: number; from: number; to: number };

export const SCRAMBLE_MOVES = 10;

const neighbours = (cell: number) => {
  const column = cell % SIDE,
    row = Math.floor(cell / SIDE);
  const found: number[] = [];
  if (column > 0) found.push(cell - 1);
  if (column < SIDE - 1) found.push(cell + 1);
  if (row > 0) found.push(cell - SIDE);
  if (row < SIDE - 1) found.push(cell + SIDE);
  return found;
};

/**
 * The shuffle then the solution, as one list of moves: a fixed walk of the gap from the solved
 * board that never steps straight back, followed by the same moves undone in reverse order.
 */
export function puzzleMoves(): SlideMove[] {
  const cells = Array.from({ length: SIDE * SIDE }, (_, cell) => cell);
  let gap = GAP,
    previous = -1;
  const scramble: SlideMove[] = [];
  for (let step = 0; step < SCRAMBLE_MOVES; step++) {
    const options = neighbours(gap).filter((cell) => cell !== previous);
    const from = options[(step * 5 + 2) % options.length];
    scramble.push({ tile: cells[from], from, to: gap });
    cells[gap] = cells[from];
    cells[from] = GAP;
    previous = gap;
    gap = from;
  }
  const solution = scramble
    .slice()
    .reverse()
    .map(({ tile, from, to }) => ({ tile, from: to, to: from }));
  return [...scramble, ...solution];
}

/**
 * Where each tile (and the gap, as tile 15) sits once shuffled, and its turn in the solve: tiles go
 * home in the order the solution first touches them. Worked out once here, so the shader needs no
 * move history (replaying moves per particle is too heavy for some graphics drivers to compile).
 */
export function shuffledBoard() {
  const moves = puzzleMoves();
  const cells = Array.from({ length: SIDE * SIDE }, (_, cell) => cell);
  for (const { tile, from, to } of moves.slice(0, SCRAMBLE_MOVES)) {
    cells[to] = tile;
    cells[from] = GAP;
  }
  const cellOf = new Array<number>(SIDE * SIDE);
  cells.forEach((tile, cell) => (cellOf[tile] = cell));
  const turnOf = new Array<number>(SIDE * SIDE).fill(0);
  const order = [...new Set(moves.slice(SCRAMBLE_MOVES).map(({ tile }) => tile))];
  order.forEach((tile, turn) => (turnOf[tile] = turn));
  return { cellOf, turnOf, turns: order.length };
}

const BOARD = shuffledBoard();

/** Reads back what a particle's w packs. */
export function unpackPuzzle(w: number) {
  const turn = Math.floor(w / 4096),
    cell = Math.floor((w % 4096) / 256),
    part = Math.floor((w % 256) / 16);
  return { tile: w % 16, part, cell, turn };
}

/** A 4 x 4 sliding puzzle: it shuffles on arrival, then solves itself as the visitor scrolls. */
export const puzzle: StoryScenePlugin = {
  scene: 'puzzle',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    const digits = Array.from({ length: GAP }, (_, tile) => numberPixels(tile));
    for (let i = 0; i < count; i++) {
      const pick = random();
      const tile = Math.floor(random() * GAP);
      let part: number = PART.outline;
      let x: number, y: number;
      if (pick < 0.08) {
        part = PART.frame;
        [x, y] = squareEdge(random, FRAME);
      } else if (pick < 0.13) {
        part = PART.gap;
        [x, y] = squareEdge(random, HALF * 0.8);
      } else if (pick < 0.4) {
        part = PART.fill;
        x = (random() * 2 - 1) * HALF;
        y = (random() * 2 - 1) * HALF;
      } else if (pick < 0.7) {
        part = PART.digit;
        const pixels = digits[tile];
        const [px, py] = pixels[Math.floor(random() * pixels.length)];
        x = (px + random() - 0.5) * PIXEL;
        y = (py + random() - 0.5) * PIXEL;
      } else {
        [x, y] = squareEdge(random, HALF);
      }
      const owner = part === PART.gap ? GAP : tile;
      const [cx, cy] = part === PART.frame ? [0, 0] : cellCentre(owner);
      const packed = owner + 16 * part + 256 * BOARD.cellOf[owner] + 4096 * BOARD.turnOf[owner];
      targets.set([cx + x, cy + y, (random() - 0.5) * 0.01, packed], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
vec2 puzzleCell(float cell) {
  return vec2(mod(cell,4.)-1.5,1.5-floor(cell/4.))*${PITCH};
}
Sample puzzleScene(vec4 d, vec3 seed) {
  float turn = floor(d.w/4096.);
  float shuffled = floor(mod(d.w,4096.)/256.);
  float part = floor(mod(d.w,256.)/16.);
  float tile = mod(d.w,16.);
  vec3 p = d.xyz;
  bool live = uMotion > 0.5;
  vec3 white = vec3(0.92,0.97,1.12);
  if (part > 3.5) {
    return Sample(p,mix(white,uAccent,0.25),0.05,1.+0.4*seed.x);
  }
  // The shuffle plays on arrival; then each tile glides home in its turn as the visitor scrolls.
  float turns = ${BOARD.turns}.;
  float scramble = live ? clamp((uSceneTime-0.5)/1.6-turn*0.04,0.,1.) : 1.;
  float solve = live ? clamp(clamp(uThrough/0.75,0.,1.)*turns-turn,0.,1.) : 1.;
  float a = scramble*scramble*(3.-2.*scramble);
  float b = solve*solve*solve*(solve*(solve*6.-15.)+10.);
  vec2 home = puzzleCell(tile);
  vec2 here = mix(mix(home,puzzleCell(shuffled),a),home,b);
  float gliding = sin(3.14159*solve)+sin(3.14159*scramble)*0.5;
  vec2 offset = p.xy-home;
  vec2 hoverAt = uPointerScene-here;
  float over = step(abs(hoverAt.x),${HALF}) * step(abs(hoverAt.y),${HALF});
  float lift = live ? over*step(tile,14.5) : 0.;
  p.xy = here+offset*(1.+0.05*lift);
  p.z += 0.05*lift+0.015*sin(uTime*1.1-(here.x+here.y)*5.)*uMotion;
  float flash = 0.;
  if (live) {
    float front = mix(-1.1,1.1,clamp((uThrough-0.75)/0.25,0.,1.));
    float behind = (here.x-here.y)*0.5+offset.x*0.3-front;
    flash = exp(-behind*behind*28.)*step(0.76,uThrough)*step(uThrough,0.999);
  }
  float glow = max(gliding*0.8,flash)+0.25*lift;
  vec3 tint = mix(white,uAccent,0.3+0.6*glow);
  if (part > 2.5) {
    return Sample(p,mix(tint,uSecondary,0.3),0.045+0.05*gliding,1.+0.3*seed.x);
  }
  if (part > 1.5) {
    return Sample(p,mix(white,uAccent,0.2+0.7*glow),0.11+0.1*glow,1.05+0.4*seed.x);
  }
  if (part > 0.5) {
    return Sample(p,tint,0.02+0.035*glow,1.+0.4*seed.x);
  }
  return Sample(p,tint,0.085+0.1*glow,1.1+0.5*seed.x);
}
`,
};

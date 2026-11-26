import type { Walk } from './road-story';

export type Branch = 'upper' | 'lower';
export type Point = { x: number; y: number };
export type BranchHint = { path: string; tip: Point };
export type Road = { hint: BranchHint; path: string; end: Point; seed: number };
const closeFrame = { width: 600, height: 320, left: 176, top: 160 };
const wideFrame = { width: 820, height: 360, left: 448, top: 180 };
export const frameAt = (step: number) => step ? wideFrame : closeFrame;
export const openingTrail = 'M -171 34 C -120 44 -102 -32 -62 -22 S -21 4 0 0';
export function roadFrom(fork: Point, seed: number, branch: Branch): Road {
  const side = branch === 'upper' ? -1 : 1;
  const nextSeed = (Math.imul(seed ^ (side < 0 ? 37 : 71), 1597334677) + 12345) >>> 0;
  const bend = 31 + nextSeed % 52;
  const rise = 53 + (nextSeed >>> 8) % 66;
  const tip = { x: fork.x + 140, y: fork.y + side * 48 };
  const end = { x: fork.x + 400, y: fork.y + side * rise };
  const hint = `M ${fork.x} ${fork.y} C ${fork.x + 43} ${fork.y}, ${fork.x + 77} ${fork.y + side * 47}, ${tip.x} ${tip.y}`;
  return {
    hint: { path: hint, tip }, end, seed: nextSeed,
    path: hint + ` C ${fork.x + 191} ${tip.y}, ${fork.x + 201} ${fork.y + side * bend}, ${fork.x + 250} ${fork.y + side * bend} S ${fork.x + 344} ${end.y}, ${end.x} ${end.y}`,
  };
}

export function viewBox(point: Point, frame: typeof closeFrame) {
  return `${point.x - frame.left} ${point.y - frame.top} ${frame.width} ${frame.height}`;
}

export function historyPoint(walk: Walk, position: number): Point {
  const index = Math.floor(position);
  const choice = walk.choices[index];
  if (!choice) return walk.fork;
  const progress = position - index;
  return {
    x: choice.fork.x + (choice.road.end.x - choice.fork.x) * progress,
    y: choice.fork.y + (choice.road.end.y - choice.fork.y) * progress,
  };
}

export function historyCamera(walk: Walk, position: number): Point {
  const point = historyPoint(walk, position);
  const ahead = walk.fork.x - point.x;
  return { x: point.x + Math.min(220, ahead * .55), y: point.y };
}

export function branchAt(point: Point, fork: Point): Branch | null {
  if (point.x < fork.x + 30) return null;
  if (point.y < fork.y - 18) return 'upper';
  if (point.y > fork.y + 18) return 'lower';
  return null;
}

export function ease(progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * (3 - 2 * t);
}

export function nearestRoadProgress(point: Point, sample: (progress: number) => Point) {
  let nearest = 0;
  let distance = Infinity;
  for (let i = 0; i <= 40; i++) {
    const progress = i / 40;
    const candidate = sample(progress);
    const squared = (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2;
    if (squared < distance) {
      nearest = progress;
      distance = squared;
    }
  }
  return nearest;
}

export function mergeIntoRoad(point: Point, offset: Point, elapsed: number): Point {
  const remaining = 1 - ease(elapsed / .24);
  return { x: point.x + offset.x * remaining, y: point.y + offset.y * remaining };
}

export function flightAt(elapsed: number, fromStep: number, entry?: number) {
  const start = entry ?? 0;
  const light = start + (1 - start) * ease(elapsed);
  // On drag release the camera catches up after the light rejoins the road.
  const camera = entry === undefined ? light : ease((elapsed - .27) / .73);
  const from = frameAt(fromStep);
  const to = frameAt(fromStep + 1);
  const mix = (start: number, end: number) => start + (end - start) * camera;
  return { light, camera, frame: {
    width: mix(from.width, to.width), height: mix(from.height, to.height),
    left: mix(from.left, to.left), top: mix(from.top, to.top),
  } };
}



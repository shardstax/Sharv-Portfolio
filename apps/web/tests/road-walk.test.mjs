import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrive, opening, sceneAt } from '../src/lib/road-story.ts';
import { branchAt, flightAt, frameAt, historyCamera, historyPoint, mergeIntoRoad, nearestRoadProgress, roadFrom } from '../src/lib/road-walk.ts';

test('a released light leads the camera before both reach the next fork', () => {
  const early = flightAt(.25, 0, .1);
  assert.ok(early.light > 0);
  assert.equal(early.camera, 0);
  assert.deepEqual(early.frame, frameAt(0));

  const midpoint = flightAt(.55, 0, .1);
  assert.ok(midpoint.camera > 0 && midpoint.camera < midpoint.light);
  assert.ok(midpoint.frame.width > frameAt(0).width);
  assert.deepEqual(flightAt(1, 0, .1), { light: 1, camera: 1, frame: frameAt(1) });
});

test('a click uses the same progress for the light and camera throughout the move', () => {
  for (let i = 0; i <= 50; i++) {
    const { light, camera } = flightAt(i / 50, 1);
    assert.equal(camera, light);
  }
  assert.deepEqual(flightAt(1, 0), { light: 1, camera: 1, frame: frameAt(1) });
});

test('only the chosen path advances and the skipped trail stays in the next frame', () => {
  let walk = opening;
  for (let i = 0; i < 100; i++) {
    const branch = i % 2 ? 'upper' : 'lower';
    const chosen = roadFrom(walk.fork, walk.seed, branch);
    const alternative = branch === 'upper' ? 'lower' : 'upper';
    const skipped = roadFrom(walk.fork, walk.seed, alternative);
    const next = arrive(walk, chosen, branch, skipped.hint);
    assert.equal(next.step, i + 1);
    const scene = sceneAt(walk);
    assert.deepEqual(next.choices, [...walk.choices, {
      sceneId: walk.sceneId, branch,
      taken: scene[branch].label, skipped: scene[alternative].label, outcome: scene[branch].outcome,
      fork: walk.fork, road: chosen, untaken: skipped.hint,
    }]);
    assert.equal(next.sceneId, scene[branch].next);
    assert.deepEqual(sceneAt(next, i), scene);
    assert.deepEqual(next.fork, chosen.end);
    assert.equal(next.choices.at(-1).road.path, chosen.path);
    const frame = frameAt(next.step);
    assert.ok(skipped.hint.tip.x > next.fork.x - frame.left);
    assert.ok(Math.abs(skipped.hint.tip.y - next.fork.y) < frame.top);
    assert.equal(branchAt(skipped.hint.tip, next.fork), null);
    walk = next;
  }
  assert.deepEqual(historyPoint(walk, 0), opening.fork);
  assert.deepEqual(historyPoint(walk, 100), walk.fork);
  assert.deepEqual(historyPoint(walk, 12), walk.choices[12].fork);
  const { fork, road } = walk.choices[12];
  assert.deepEqual(historyPoint(walk, 12.5), { x: (fork.x + road.end.x) / 2, y: (fork.y + road.end.y) / 2 });
});

test('a dragged light starts at the release point and joins the chosen road smoothly', () => {
  const release = { x: 120, y: -25 };
  const sample = progress => ({ x: progress * 400, y: 0 });
  const entry = nearestRoadProgress(release, sample);
  const join = sample(entry);
  const offset = { x: release.x - join.x, y: release.y - join.y };
  assert.equal(entry, .3);
  assert.equal(flightAt(0, 0, entry).light, entry);
  assert.deepEqual(mergeIntoRoad(join, offset, 0), release);
  const midway = flightAt(.12, 0, entry);
  const point = mergeIntoRoad(sample(midway.light), offset, .12);
  assert.ok(point.x > release.x && point.y > release.y && point.y < 0);
  assert.deepEqual(mergeIntoRoad(sample(1), offset, 1), sample(1));
});

test('the current fork stays in frame while looking back one fork', () => {
  const road = roadFrom(opening.fork, opening.seed, 'upper');
  const walk = arrive(opening, road, 'upper', roadFrom(opening.fork, opening.seed, 'lower').hint);
  const frame = frameAt(walk.step);
  const camera = historyCamera(walk, 0);
  const right = camera.x - frame.left + frame.width;
  const tip = roadFrom(walk.fork, walk.seed, 'upper').hint.tip;
  assert.ok(tip.x < right);
  assert.deepEqual(historyCamera(walk, walk.step), walk.fork);
});

function choose(walk, branch) {
  const other = branch === 'upper' ? 'lower' : 'upper';
  return arrive(walk, roadFrom(walk.fork, walk.seed, branch), branch, roadFrom(walk.fork, walk.seed, other).hint);
}

test('the same sequence after a different first choice leads to a different chapter', () => {
  const interview = choose(opening, 'upper');
  const driver = choose(opening, 'lower');
  assert.match(sceneAt(interview).prompt, /demo slot/);
  assert.match(sceneAt(driver).prompt, /handwritten list/);
  const pilot = choose(interview, 'upper');
  const fieldTest = choose(driver, 'upper');
  assert.match(sceneAt(pilot).prompt, /paid pilot/);
  assert.match(sceneAt(fieldTest).prompt, /exposed stop/);
  assert.equal(sceneAt(pilot, 1), sceneAt(interview));
  assert.equal(sceneAt(fieldTest, 1), sceneAt(driver));
});

test('every reachable scene offers two distinct destinations and every path can continue', () => {
  const visited = new Set();
  const remaining = [opening];
  while (remaining.length) {
    const walk = remaining.pop();
    if (visited.has(walk.sceneId)) continue;
    visited.add(walk.sceneId);
    const scene = sceneAt(walk);
    assert.notEqual(scene.upper.next, scene.lower.next);
    for (const branch of ['upper', 'lower']) {
      const next = choose(walk, branch);
      assert.notEqual(next.sceneId, walk.sceneId);
      assert.ok(sceneAt(next).prompt);
      remaining.push(next);
    }
  }
  assert.equal(visited.size, 11);
});

test('a shared scene remembers how the walk began', () => {
  const fromLab = ['upper', 'upper', 'upper', 'lower', 'lower'].reduce(choose, opening);
  const fromBus = ['lower', 'lower', 'upper', 'lower'].reduce(choose, opening);
  assert.equal(fromLab.sceneId, fromBus.sceneId);
  assert.match(sceneAt(fromLab).prompt, /the lab asks/);
  assert.match(sceneAt(fromBus).prompt, /the driver texts/);
  assert.equal(sceneAt(choose(fromBus, 'upper'), fromBus.step).prompt, sceneAt(fromBus).prompt);
});

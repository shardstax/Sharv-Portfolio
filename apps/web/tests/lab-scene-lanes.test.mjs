import assert from 'node:assert/strict';
import test from 'node:test';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';
import { LANE_COUNT, laneY, lanes } from '../src/components/lab/scenes/story/lanes.ts';

const context = { projects: [], skills: [], tags: [] };

test('lanes never touch along their whole length', () => {
  for (let step = 0; step <= 200; step++) {
    const x = step / 200 - 0.5;
    const heights = Array.from({ length: LANE_COUNT }, (_, lane) => laneY(lane, x)).sort((a, b) => a - b);
    for (let i = 1; i < heights.length; i++)
      assert.ok(heights[i] - heights[i - 1] > 0.008, `lanes ${i - 1} and ${i} at ${x}`);
    assert.ok(Math.abs(heights[0]) <= 0.44 && Math.abs(heights[heights.length - 1]) <= 0.44);
  }
});

test('the lanes visibly pinch and spread', () => {
  const gaps = Array.from({ length: 101 }, (_, i) => laneY(1, i / 100 - 0.5) - laneY(0, i / 100 - 0.5));
  assert.ok(Math.max(...gaps) > 2 * Math.min(...gaps));
});

test('every particle belongs to a lane inside the box', () => {
  const targets = lanes.build(6000, seededRandom(9), context);
  for (let i = 0; i < 6000; i++) {
    const [x, y, z, w] = targets.subarray(i * 4, i * 4 + 4);
    assert.ok(Math.abs(x) <= 0.5 && Math.abs(y) <= 0.05 && Math.abs(z) <= 0.5);
    assert.ok(w % 16 < LANE_COUNT);
  }
});

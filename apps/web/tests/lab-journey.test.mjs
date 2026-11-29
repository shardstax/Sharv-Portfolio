import assert from 'node:assert/strict';
import test from 'node:test';
import { journeyStage, LabStore } from '../src/components/lab/lab-store.ts';
import { ChapterClock } from '../src/components/lab/scenes/story/chapter-clock.ts';

test('measured chapters hold at viewport boundaries and transfer linearly in either direction', () => {
  const stage = (scroll) =>
    journeyStage(
      [
        { top: -scroll, height: 1200 },
        { top: 1200 - scroll, height: 800 },
        { top: 2000 - scroll, height: 1600 },
      ],
      800,
    );
  for (const [y, expected] of [
    [-10, 0],
    [0, 0],
    [400, 0],
    [600, 0.25],
    [1200, 1],
    [1600, 1.5],
    [2000, 2],
    [3000, 2],
    [800, 0.5],
  ]) {
    assert.equal(stage(y), expected);
  }
  assert.equal(journeyStage([], 800), 0);
  assert.equal(journeyStage([{ top: -800, height: 800 }], 800), 0);
});

test('the store reads chapters by id and forgets them all together', () => {
  const store = new LabStore();
  store.update({ stageKeys: ['name', 'spark'], stageScenes: ['name', 'puzzle'], stage: 1, drift: true });
  store.measureSection('spark', -200, 1200, 800);
  assert.equal(store.sections.spark.through, 0.5);
  assert.equal(store.drift, true);
  store.clearSections();
  assert.deepEqual([store.sections, store.stageKeys, store.stageScenes, store.stage], [{}, [], [], 0]);
});

test('a chapter starts its clock when it becomes the nearest and starts over on a return', () => {
  const clock = new ChapterClock();
  assert.deepEqual(clock.advance(0, 10), { from: 0, to: 0 });
  assert.deepEqual(clock.advance(0, 14), { from: 4, to: 4 });
  // Leaving: the next chapter waits until the particles are mostly there.
  assert.deepEqual(clock.advance(0.3, 15), { from: 5, to: 0 });
  assert.deepEqual(clock.advance(0.6, 16), { from: 6, to: 0 });
  assert.deepEqual(clock.advance(0.8, 17), { from: 7, to: 1 });
  assert.deepEqual(clock.advance(1, 18), { from: 2, to: 2 });
  assert.deepEqual(clock.advance(2, 19), { from: 0, to: 0 });
  // Coming back to the first chapter restarts it.
  assert.deepEqual(clock.advance(0, 30), { from: 0, to: 0 });
});

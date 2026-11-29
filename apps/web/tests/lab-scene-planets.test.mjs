import assert from 'node:assert/strict';
import test from 'node:test';
import { planetPosition, planetRadius, planets } from '../src/components/lab/scenes/story/planets.ts';

const context = (count) => ({
  projects: Array.from({ length: count }, (_, i) => ({ slug: `p${i}`, title: `P${i}` })),
  skills: [],
  tags: [],
});
const generator = () => {
  let state = 7;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
};

test('planet positions are a pure function of time and stay inside the box', () => {
  for (const time of [0, 13.7, 600]) {
    const first = planetPosition(2, 5, time);
    assert.deepEqual(first, planetPosition(2, 5, time));
    for (const value of first) assert.ok(Math.abs(value) + planetRadius(2) < 0.5);
  }
  assert.notDeepEqual(planetPosition(0, 5, 0), planetPosition(0, 5, 10));
});

test('every particle is built finite for 0, 1 and 12 projects', () => {
  for (const count of [0, 1, 12]) {
    const targets = planets.build(3000, generator(), context(count));
    assert.equal(targets.length, 12000);
    assert.ok(targets.every(Number.isFinite));
  }
});

test('planet particles carry their planet and are capped at eight planets', () => {
  const targets = planets.build(3000, generator(), context(12));
  const kinds = new Set();
  for (let i = 3; i < targets.length; i += 4) {
    if (targets[i] >= 0 && targets[i] < 100) kinds.add(targets[i]);
  }
  assert.deepEqual(
    [...kinds].sort((a, b) => a - b),
    Array.from({ length: 8 }, (_, i) => 80 + i),
  );
});

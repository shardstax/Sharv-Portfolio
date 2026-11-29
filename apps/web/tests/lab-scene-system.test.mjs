import assert from 'node:assert/strict';
import test from 'node:test';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';
import { SYSTEM_NODES, system } from '../src/components/lab/scenes/story/system.ts';

const context = { projects: [], skills: [], tags: [] };

test('the system diagram keeps every node inside the unit box and apart from the others', () => {
  for (const { x, y, scale } of SYSTEM_NODES) {
    assert.ok(Math.abs(x) + 0.075 * scale <= 0.5);
    assert.ok(Math.abs(y) + 0.055 * scale <= 0.5);
  }
  for (const a of SYSTEM_NODES)
    for (const b of SYSTEM_NODES)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.14, `${a.name} ${b.name}`);
});

test('the system scene builds every kind of particle and generates valid-looking GLSL', () => {
  const targets = system.build(4000, seededRandom(1), context);
  const kinds = new Set();
  for (let i = 0; i < targets.length; i += 4) {
    const w = targets[i + 3];
    kinds.add(w < 0 ? 'dust' : w < 100 ? 'link' : w < 120 ? 'outline' : w < 200 ? 'fill' : 'packet');
  }
  assert.equal(kinds.size, 5);
  // A malformed literal such as "0.9." or "1.2.3" is the usual way generated GLSL goes wrong.
  assert.doesNotMatch(system.glsl, /\d\.\d+\./);
  assert.doesNotMatch(system.glsl, /undefined|NaN/);
});

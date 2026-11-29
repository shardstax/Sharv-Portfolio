import assert from 'node:assert/strict';
import test from 'node:test';
import { lights } from '../src/components/lab/scenes/story/lights.ts';

const context = { projects: [], skills: [], tags: [] };
const generator = () => {
  let state = 3;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
};

test('lights build a finite, wide field with rays and dust', () => {
  const targets = lights.build(4000, generator(), context);
  assert.equal(targets.length, 16000);
  assert.ok(targets.every(Number.isFinite));
  let minX = 1,
    maxX = -1,
    rays = 0;
  for (let i = 0; i < targets.length; i += 4) {
    if (targets[i + 3] <= -10) rays++;
    if (targets[i + 3] < 0) continue;
    minX = Math.min(minX, targets[i]);
    maxX = Math.max(maxX, targets[i]);
  }
  assert.ok(maxX - minX > 0.85);
  assert.ok(rays > 0);
});

test('the shader defines the scene function', () => {
  assert.match(lights.glsl, /Sample lightsScene\(vec4 d, vec3 seed\)/);
});

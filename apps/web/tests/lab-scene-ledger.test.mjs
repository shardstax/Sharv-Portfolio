import assert from 'node:assert/strict';
import test from 'node:test';
import { ledger } from '../src/components/lab/scenes/story/ledger.ts';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';

const context = { projects: [], skills: [], tags: [] };

test('the ledger fills three columns evenly and keeps a stray few', () => {
  const targets = ledger.build(6000, seededRandom(1), context);
  const columns = [0, 0, 0];
  let strays = 0;
  for (let i = 0; i < targets.length; i += 4) {
    const w = targets[i + 3];
    if (w >= 6) continue;
    columns[Math.floor(w / 2)]++;
    strays += w % 2;
  }
  const total = columns.reduce((sum, value) => sum + value, 0);
  for (const column of columns) assert.ok(Math.abs(column / total - 1 / 3) < 0.05);
  assert.ok(strays > 0 && strays < total * 0.1);
});

test('the ledger GLSL has no malformed numbers', () => {
  assert.doesNotMatch(ledger.glsl, /\d\.\d+\./);
  assert.doesNotMatch(ledger.glsl, /undefined|NaN/);
});

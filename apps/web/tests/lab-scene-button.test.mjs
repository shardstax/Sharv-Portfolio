import assert from 'node:assert/strict';
import test from 'node:test';
import { button } from '../src/components/lab/scenes/story/button.ts';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';

const context = { projects: [], skills: [], tags: [] };

test('the button scene draws a screen with a pill button and an arrow on it', () => {
  const targets = button.build(8000, seededRandom(5), context);
  const counts = new Array(7).fill(0);
  for (let i = 0; i < targets.length; i += 4) counts[targets[i + 3]]++;
  assert.ok(
    counts.every((n) => n > 50),
    counts.join(),
  );
  // The button sits in the lower half of the screen, the arrow inside it.
  for (let i = 0; i < targets.length; i += 4) {
    if (targets[i + 3] === 3) assert.ok(Math.abs(targets[i + 1] + 0.2) < 0.06);
  }
});

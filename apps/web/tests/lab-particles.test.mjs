import assert from 'node:assert/strict';
import test from 'node:test';
import { PortraitStatic } from '../src/components/lab/scenes/portrait-static.ts';
import { sceneBox } from '../src/components/lab/scenes/story/scene-box.ts';

test('portrait electricity rests, pulses briefly, and restarts its wait when hidden', () => {
  const timer = new PortraitStatic(),
    midpoint = () => 0.5;
  assert.equal(timer.advance(5.99, true, midpoint), 0);
  assert.ok(timer.advance(0.18, true, midpoint) > 0.5);
  assert.equal(timer.advance(0.22, true, midpoint), 0);
  assert.equal(timer.advance(4, true, midpoint), 0);
  assert.equal(timer.advance(0, false, midpoint), 0);
  assert.equal(timer.advance(4, true, midpoint), 0);
});

test('the scene box stays clear of the chapter text and inside the screen', () => {
  for (const [width, height] of [
    [16, 9],
    [16, 10],
    [21, 9],
    [10, 10],
  ]) {
    const box = sceneBox(width, height, false);
    // The text keeps the left 42% of the content; the box must start to its right.
    assert.ok(box.x - box.size / 2 >= -0.08 * width, `${width}x${height} clears the text`);
    assert.ok(box.x + box.size / 2 <= width / 2, `${width}x${height} stays on screen`);
    assert.ok(box.size <= height * 0.62);
  }
  const phone = sceneBox(4, 8.6, true);
  assert.equal(phone.x, 0);
  assert.ok(phone.y - phone.size / 2 > -0.05 * 8.6, 'the phone scene stays above the text');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { contentSections, sectionFrame } from '../src/components/lab/lab-store.ts';
import { SKIES, skyPhase } from '../src/components/lab/sky.ts';
import { measureForeground } from '../src/components/lab/scenes/portrait-depth.ts';

test('Lab navigation keeps the enabled chapters in story order and closes with Principle', () => {
  const settings = {
    sections: [
      { key: 'hero', enabled: true, order: 30 },
      { key: 'boot', enabled: true, order: 0 },
      { key: 'work', enabled: true, order: 40 },
      { key: 'portrait', enabled: true, order: 10 },
      { key: 'skills', enabled: false, order: 20 },
      { key: 'beyond', enabled: true, order: 50 },
    ],
    copy: { workTitle: 'Recent builds' },
  };
  assert.deepEqual(contentSections(settings), [
    { key: 'hero', title: 'Hero' },
    { key: 'work', title: 'Recent builds' },
    { key: 'portrait', title: 'Principle' },
  ]);
  assert.equal(settings.sections[0].key, 'hero');
  settings.sections[3].enabled = false;
  assert.deepEqual(
    contentSections(settings).map((section) => section.key),
    ['hero', 'work'],
  );
});

test('scroll coverage continuously hands the shared cloud to the adjacent section', () => {
  for (const entering of [0, 0.25, 0.5, 0.75, 1]) {
    const boundary = 800 * (1 - entering);
    assert.equal(sectionFrame(boundary - 1000, 1000, 800).coverage, 1 - entering);
    assert.equal(sectionFrame(boundary, 1200, 800).coverage, entering);
  }
  assert.equal(sectionFrame(800, 1000, 800).progress, 0);
  assert.equal(sectionFrame(-1000, 1000, 800).progress, 1);
  // A held section animates through its own height beyond one screen.
  assert.equal(sectionFrame(0, 1800, 800).through, 0);
  assert.equal(sectionFrame(-500, 1800, 800).through, 0.5);
  assert.equal(sectionFrame(-1000, 1800, 800).through, 1);
  assert.equal(sectionFrame(1650, 1000, 800).nearby, false);
  assert.equal(sectionFrame(-1850, 1000, 800).nearby, false);
});

test('portrait depth stretches a narrow foreground range while rejecting background and outliers', () => {
  const front = new Uint8ClampedArray(400 * 4),
    depth = new Uint8ClampedArray(front.length);
  for (let i = 0; i < 400; i++) {
    const x = i % 20,
      y = Math.floor(i / 20);
    const foreground = x >= 5 && x < 15 && y >= 5 && y < 15;
    const shade = x < 10 ? 121 : 127;
    front.set(foreground ? [110, 110, 110, 255] : [5, 5, 5, 255], i * 4);
    depth.set(foreground ? [shade, shade, shade, 255] : [0, 0, 0, 255], i * 4);
  }
  front.set([255, 255, 255, 0], 0);
  depth.set([255, 255, 255, 255], (5 * 20 + 5) * 4);
  depth.set([0, 0, 0, 255], (14 * 20 + 14) * 4);
  const result = measureForeground(front, 20, depth);
  assert.equal(result.foreground.length, 100);
  assert.deepEqual([result.left, result.right, result.top, result.bottom], [5, 14, 5, 14]);
  assert.equal(result.lo, 121);
  assert.equal(result.hi, 127);
  depth.fill(100);
  const flat = measureForeground(front, 20, depth);
  assert.equal(flat.hi, flat.lo);
  assert.equal(measureForeground(new Uint8ClampedArray(16), 2).foreground.length, 0);
});

test('the sky follows the visitor clock and every sky stays dark', () => {
  assert.deepEqual([0, 4, 5, 7, 8, 16, 17, 20, 21, 23].map(skyPhase), [
    'night',
    'night',
    'dawn',
    'dawn',
    'day',
    'day',
    'dusk',
    'dusk',
    'night',
    'night',
  ]);
  for (const { ground } of Object.values(SKIES)) {
    const light = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16));
    assert.ok(Math.max(...light) < 20, `${ground} stays dark`);
  }
});

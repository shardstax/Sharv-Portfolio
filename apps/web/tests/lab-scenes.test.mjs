import assert from 'node:assert/strict';
import test from 'node:test';
import { STORY_SCENES } from '../src/components/lab/story.ts';
import { isPluginScene } from '../src/components/lab/scenes/story/plugin.ts';
import {
  buildSceneTargets,
  seededRandom,
  TARGET_WIDTH,
} from '../src/components/lab/scenes/story/scene-targets.ts';
import { button } from '../src/components/lab/scenes/story/button.ts';
import { contact } from '../src/components/lab/scenes/story/contact.ts';
import { doors } from '../src/components/lab/scenes/story/doors.ts';
import { lanes } from '../src/components/lab/scenes/story/lanes.ts';
import { ledger } from '../src/components/lab/scenes/story/ledger.ts';
import { lights } from '../src/components/lab/scenes/story/lights.ts';
import { planets } from '../src/components/lab/scenes/story/planets.ts';
import { puzzle } from '../src/components/lab/scenes/story/puzzle.ts';
import { system } from '../src/components/lab/scenes/story/system.ts';

const plugins = [puzzle, button, system, ledger, doors, lanes, planets, lights, contact];
const context = { projects: [{ slug: 'one', title: 'One' }], skills: ['Java'], tags: ['Kafka'] };
const COUNT = 5000;

test('every scene but the name and the face has a placeholder', () => {
  assert.deepEqual(
    plugins.map(({ scene }) => scene),
    STORY_SCENES.map(({ key }) => key).filter(isPluginScene),
  );
});

test('each scene places every particle, deterministically, inside the unit box', () => {
  for (const plugin of plugins) {
    const targets = plugin.build(COUNT, seededRandom(7), context);
    assert.equal(targets.length, COUNT * 4, plugin.scene);
    assert.deepEqual(plugin.build(COUNT, seededRandom(7), context), targets, plugin.scene);
    for (let i = 0; i < COUNT; i++) {
      const [x, y, z, w] = targets.subarray(i * 4, i * 4 + 4);
      assert.ok([x, y, z, w].every(Number.isFinite), plugin.scene);
      assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 0.5, `${plugin.scene} ${x} ${y} ${z}`);
    }
    assert.match(plugin.glsl, new RegExp(`Sample ${plugin.scene}Scene\\(vec4 d, vec3 seed\\)`));
  }
});

test('the placeholders are clearly different forms', () => {
  // A 16 x 16 picture of where each form puts its particles.
  const picture = (targets) => {
    const cells = new Array(256).fill(0);
    for (let i = 0; i < targets.length; i += 4) {
      const column = Math.min(15, Math.floor((targets[i] + 0.5) * 16));
      const row = Math.min(15, Math.floor((targets[i + 1] + 0.5) * 16));
      cells[row * 16 + column]++;
    }
    return cells.map((n) => n / (targets.length / 4));
  };
  const pictures = plugins.map((plugin) => picture(plugin.build(COUNT, seededRandom(3), context)));
  for (let a = 0; a < pictures.length; a++)
    for (let b = a + 1; b < pictures.length; b++) {
      const difference = pictures[a].reduce((sum, n, i) => sum + Math.abs(n - pictures[b][i]), 0);
      assert.ok(difference > 0.5, `${plugins[a].scene} and ${plugins[b].scene} look alike`);
    }
});

test('the target texture keeps one block of rows per scene, in order', () => {
  const count = TARGET_WIDTH + 10;
  const targets = buildSceneTargets([lanes, doors], count, context);
  assert.equal(targets.rows, 2);
  assert.equal(targets.height, 4);
  assert.equal(targets.data.length, TARGET_WIDTH * 4 * 4);
  assert.deepEqual(
    [...targets.blocks],
    [
      ['lanes', 0],
      ['doors', 1],
    ],
  );
  const block = targets.rows * TARGET_WIDTH * 4;
  const doorTargets = targets.data.subarray(block, block + count * 4);
  assert.deepEqual(buildSceneTargets([doors], count, context).data.subarray(0, count * 4), doorTargets);
  assert.equal(buildSceneTargets([], count, context).blocks.size, 0);
  const broken = { scene: 'lights', build: () => new Float32Array(4), glsl: '' };
  assert.throws(() => buildSceneTargets([broken], count, context), /lights/);
});

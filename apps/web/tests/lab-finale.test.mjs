import assert from 'node:assert/strict';
import test from 'node:test';
import { advect, createFlow, sampleField, signedDistance } from '../src/components/lab/contact-field.ts';
import {
  boundPosition,
  coverflowPose,
  elasticPosition,
  monogram,
  projectScroll,
  releasePosition,
  scrollPosition,
  seeded,
  workCards,
} from '../src/components/lab/work.ts';
import { contactProblems } from '../src/components/site/use-contact-form.ts';

const project = (fields) => ({
  slug: 'air-stay',
  title: 'AirStay',
  summary: 'Bookings that never double-sell.',
  tags: ['Java', 'Spring Boot', 'PostgreSQL', 'Redis', 'Kafka', 'Docker'],
  sourceUrl: 'https://github.com/example/air-stay',
  art: 'stay',
  ...fields,
});

test('work cards tell the deep dive when there is one, otherwise the highlights', () => {
  const [dive, plain, bare] = workCards([
    project({
      deepDive: {
        problem: 'Overbooking.',
        constraints: [],
        design: 'Row locks.',
        tradeoffs: [],
        results: ['Zero', 'double sells.'],
      },
    }),
    project({ slug: 'b', highlights: ['One', 'Two', 'Three', 'Four'] }),
    project({ slug: 'c' }),
  ]);
  assert.deepEqual(dive.story, [
    { label: 'Problem', text: 'Overbooking.' },
    { label: 'Approach', text: 'Row locks.' },
    { label: 'Result', text: 'Zero double sells.' },
  ]);
  assert.deepEqual(
    plain.story.map((block) => block.text),
    ['One', 'Two', 'Three'],
  );
  assert.deepEqual(bare.story, []);
  assert.equal(dive.tags.length, 5);
  assert.equal(bare.liveUrl, null);
  assert.equal(bare.coverMediaId, null);
});

test('page travel and project controls share a reversible playhead with a hold at each end', () => {
  for (const viewport of [520, 768, 1080]) {
    for (const count of [1, 2, 5, 12]) {
      for (const position of [0, 0.25, 1.5, count - 1]) {
        assert.equal(
          scrollPosition(projectScroll(position, viewport, count), viewport, count),
          boundPosition(position, count),
        );
      }
      assert.equal(scrollPosition(-80, viewport, count), 0);
      assert.equal(scrollPosition(viewport * 0.25, viewport, count), 0);
      assert.equal(scrollPosition(viewport * count, viewport, count), count - 1);
    }
  }
});

test('drag resists beyond either edge and release momentum is bounded', () => {
  assert.equal(elasticPosition(2.3, 5), 2.3);
  assert.ok(elasticPosition(-2, 5) < 0 && elasticPosition(-2, 5) > -0.25);
  assert.ok(elasticPosition(6, 5) > 4 && elasticPosition(6, 5) < 4.25);
  assert.equal(releasePosition(-0.2, -8, 5), 0);
  assert.equal(releasePosition(4.2, 8, 5), 4);
  assert.equal(releasePosition(2.2, 4, 5), 3);
  assert.equal(releasePosition(2.2, -4, 5), 1);
  assert.equal(releasePosition(1.2, 50, 5), 3);
  assert.equal(releasePosition(1.6, 0, 5), 2);
});

test('coverflow puts the nearest card in focus and recedes symmetrically', () => {
  const front = coverflowPose(0),
    side = coverflowPose(1),
    back = coverflowPose(2);
  assert.equal(front.blur, 0);
  assert.equal(front.opacity, 1);
  assert.equal(back.opacity, 0);
  assert.ok(front.scale > side.scale && side.scale > back.scale);
  assert.ok(front.depth > side.depth && side.depth > back.depth);
  assert.ok(back.blur > side.blur && side.blur > 0);
  assert.equal(coverflowPose(-1).angle, -side.angle);
  assert.equal(coverflowPose(-1).x, -side.x);
});

test('cover art is stable per project and monograms use the first two words', () => {
  const a = seeded('air-stay'),
    b = seeded('air-stay'),
    c = seeded('chatnest');
  const first = [a(), a(), a()];
  assert.deepEqual(first, [b(), b(), b()]);
  assert.notDeepEqual(first, [c(), c(), c()]);
  assert.ok(first.every((n) => n >= 0 && n < 1));
  assert.equal(monogram('GeoSAR Drishti'), 'GD');
  assert.equal(monogram('content-stack'), 'CS');
  assert.equal(monogram('AirStay'), 'A');
});

test('the signed distance field is negative inside letters and grows away from them', () => {
  const width = 21,
    height = 11;
  const mask = new Uint8Array(width * height);
  for (let y = 4; y <= 6; y++) for (let x = 8; x <= 12; x++) mask[y * width + x] = 1;
  const field = signedDistance(mask, width, height);
  const at = (x, y) => field.distance[y * width + x];
  assert.ok(at(10, 5) < 0);
  assert.ok(at(3, 5) > at(6, 5) && at(6, 5) > 0);
  assert.ok(Math.abs(at(7, 5)) < 1);
  const { gx } = sampleField(field, 5 / 20, 5 / 10);
  assert.ok(gx < 0, 'gradient points away from the block');
});

test('streams flow left to right, glow near the letters and respawn at the left edge', () => {
  const width = 60,
    height = 30;
  const mask = new Uint8Array(width * height);
  for (let y = 10; y < 20; y++) for (let x = 25; x < 35; x++) mask[y * width + x] = 1;
  const field = signedDistance(mask, width, height);
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const flow = createFlow(400, random);
  const start = Float32Array.from(flow.x);
  for (let i = 0; i < 20; i++) advect(flow, field, 1 / 30, i / 30, 2, random);
  let forward = 0;
  for (let i = 0; i < flow.x.length; i++) if (flow.x[i] > start[i] || flow.x[i] < 0.05) forward++;
  assert.ok(forward > flow.x.length * 0.9, `${forward} of ${flow.x.length} moved right or respawned`);
  for (let i = 0; i < flow.x.length; i++) {
    assert.ok(flow.x[i] >= -0.03 && flow.x[i] <= 1.03 && flow.y[i] >= -0.03 && flow.y[i] <= 1.03);
    assert.ok(flow.glow[i] >= 0 && flow.glow[i] <= 1);
  }
  const near = [],
    far = [];
  for (let i = 0; i < flow.x.length; i++) {
    const { d } = sampleField(field, flow.x[i], flow.y[i]);
    (Math.abs(d) < 3 ? near : far).push(flow.glow[i]);
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  assert.ok(mean(near) > mean(far), 'streams brighten along the outlines');
});

test('contact checks match between the main site and the Lab', () => {
  assert.deepEqual(Object.keys(contactProblems({})), ['name', 'email', 'message']);
  assert.deepEqual(
    contactProblems({ name: 'Ada', email: 'ada@example.com', message: 'Hello there, friend.' }),
    {},
  );
  assert.ok(contactProblems({ name: 'Ada', email: 'ada@example', message: 'Hello there, friend.' }).email);
  assert.ok(contactProblems({ name: 'Ada', email: 'ada@example.com', message: 'short' }).message);
});

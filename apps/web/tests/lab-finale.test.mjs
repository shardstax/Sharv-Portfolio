import assert from 'node:assert/strict';
import test from 'node:test';
import { advect, createFlow, sampleField, signedDistance } from '../src/components/lab/contact-field.ts';
import { monogram, ringOffset, ringPose, seeded, workCards, wrap } from '../src/components/lab/work.ts';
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

test('the ring wraps both ways and poses the front card largest and sharpest', () => {
  assert.equal(wrap(-1, 5), 4);
  assert.equal(wrap(7, 5), 2);
  assert.equal(ringOffset(4, 0, 5), -1);
  assert.equal(ringOffset(1, 4, 5), 2);
  assert.equal(ringOffset(0, 0.25, 5), -0.25);
  const front = ringPose(0, 5),
    side = ringPose(1, 5),
    back = ringPose(2, 5);
  assert.equal(front.blur, 0);
  assert.equal(front.opacity, 1);
  assert.ok(front.scale > side.scale && side.scale > back.scale);
  assert.ok(front.depth > side.depth && side.depth > back.depth);
  assert.ok(back.blur > side.blur && side.blur > 0);
  assert.deepEqual(ringPose(-1, 5).angle, -side.angle);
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

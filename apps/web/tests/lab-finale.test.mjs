import assert from 'node:assert/strict';
import test from 'node:test';
import {
  glide,
  monogram,
  nearestTurn,
  orbitAngle,
  orbitSize,
  releasePosition,
  wrap,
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

test('the orbit repeats complete lineups, with one canonical card per project', () => {
  assert.equal(orbitSize(0), 0);
  for (const count of [1, 2, 3, 6, 7, 12]) {
    const slots = orbitSize(count);
    assert.ok(slots >= 7);
    assert.equal(slots % count, 0);
    for (const front of [-slots - 1, -1, 0, 1, slots - 1, 2 * slots]) {
      const originals = Array.from({ length: count }, (_, index) =>
        wrap(nearestTurn(index, front, count), slots),
      );
      assert.equal(new Set(originals).size, count);
      assert.equal(originals[wrap(front, count)], wrap(front, slots));
    }
  }
});

test('crossing either seam selects the nearest occurrence and preserves the continuous angle', () => {
  assert.equal(nearestTurn(0, 5.8, 6), 6);
  assert.equal(nearestTurn(5, 0.2, 6), -1);
  assert.equal(nearestTurn(1, -18.8, 6), -17);
  assert.equal(wrap(-0.25, 8), 7.75);
  assert.equal(orbitAngle(16, 8), 4 * Math.PI);
  assert.equal(orbitAngle(-8, 8), -2 * Math.PI);
  assert.ok(Math.abs(orbitAngle(8.1, 8) - orbitAngle(7.9, 8) - orbitAngle(0.2, 8)) < 1e-12);
});

test('release snaps with bounded momentum and glides symmetrically between rests', () => {
  assert.equal(releasePosition(-0.6, 0), -1);
  assert.equal(releasePosition(7.8, 50), 10);
  assert.equal(releasePosition(-1.2, -50), -3);
  assert.equal(glide(0), 0);
  assert.equal(glide(0.5), 0.5);
  assert.equal(glide(1), 1);
  for (const t of [0.05, 0.12, 0.25, 0.4]) {
    assert.ok(glide(t) < t);
    assert.ok(Math.abs(glide(t) + glide(1 - t) - 1) < 1e-12);
  }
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

test('contact checks match between the main site and the Lab', () => {
  assert.deepEqual(Object.keys(contactProblems({})), ['name', 'email', 'message']);
  assert.deepEqual(
    contactProblems({ name: 'Ada', email: 'ada@example.com', message: 'Hello there, friend.' }),
    {},
  );
  assert.ok(contactProblems({ name: 'Ada', email: 'ada@example', message: 'Hello there, friend.' }).email);
  assert.ok(contactProblems({ name: 'Ada', email: 'ada@example.com', message: 'short' }).message);
});

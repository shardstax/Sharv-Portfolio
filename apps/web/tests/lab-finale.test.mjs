import assert from 'node:assert/strict';
import test from 'node:test';
import { monogram, seeded, workCards } from '../src/components/lab/work.ts';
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

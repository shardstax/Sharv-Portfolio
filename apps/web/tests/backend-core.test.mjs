import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  blueprintSchema,
  parseRepo,
  sanitize,
  seedFiles,
  usable,
  useful,
  verified,
} from '../src/server/blueprint-core.ts';
import { allowQuestion, cleanAnswer, newAskState, PER_VISITOR, WINDOW_MS } from '../src/server/ask-core.ts';

const sample = (metrics) => ({
  headline: 'Booking platform',
  nodes: [
    {
      id: 'Booking API',
      label: 'Booking API',
      kind: 'service',
      detail: 'Handles bookings',
      path: 'src/Api.java',
    },
    {
      id: 'db',
      label: 'PostgreSQL',
      kind: 'database',
      detail: 'Stores inventory',
      path: 'invented/Path.java',
    },
    { id: 'db', label: 'Duplicate', kind: 'database', detail: '', path: '' },
    { id: 'bus', label: 'Kafka', kind: 'not-a-kind', detail: 'Events', path: '' },
  ],
  edges: [
    { from: 'booking-api', to: 'db', label: 'locks rows' },
    { from: 'booking-api', to: 'ghost', label: 'dangling' },
    { from: 'db', to: 'db', label: 'self' },
  ],
  flow: {
    name: 'Booking a room',
    steps: [
      {
        label: 'POST /bookings',
        node: 'booking-api',
        detail: 'Entry point',
        weight: 40,
        path: 'src/Api.java',
      },
      { label: 'inventory.hold', node: 'missing-node', detail: 'Row lock', weight: 0, path: '../etc/passwd' },
    ],
  },
  decisions: [
    {
      question: 'Why row locks?',
      answer: 'Prevents double booking.',
      tradeoff: 'Contention',
      path: 'src/Api.java',
    },
  ],
  metrics,
  stack: ['Java', 'Java', 'PostgreSQL'],
});

test('sanitize keeps only consistent repository facts', () => {
  const clean = sanitize(sample([]), new Set(['src/Api.java']), {});
  assert.deepEqual(
    clean.nodes.map((n) => n.id),
    ['booking-api', 'db', 'bus'],
  );
  assert.equal(clean.nodes[1].path, '', 'paths outside the repo tree are dropped');
  assert.equal(clean.nodes[2].kind, 'service');
  assert.deepEqual(
    clean.edges.map((e) => e.to),
    ['db'],
  );
  assert.equal(clean.flow.steps[0].weight, 10);
  assert.equal(clean.flow.steps[1].weight, 1);
  assert.equal(clean.flow.steps[1].node, '');
  assert.equal(clean.flow.steps[1].path, '');
  assert.deepEqual(clean.stack, ['Java', 'PostgreSQL']);
  assert.ok(usable(clean));
});

test('metrics must appear verbatim in the cited file', () => {
  const metrics = [
    { label: 'p95 latency', value: '84 ms', path: 'bench/README.md' },
    { label: 'Throughput', value: '9000 rps', path: 'bench/README.md' },
    { label: 'Uptime', value: '99.99%', path: '' },
  ];
  const clean = sanitize(sample(metrics), new Set(['bench/README.md', 'src/Api.java']), {
    'bench/README.md': 'Results\n| p95 |  84   ms |\n',
  });
  assert.deepEqual(
    clean.metrics.map((m) => m.value),
    ['84 ms'],
  );
  assert.equal(
    verified({ label: 'x', value: 'fast', path: 'a' }, { a: 'fast' }),
    false,
    'a metric needs a number',
  );
});

test('owner edits skip repository checks but still normalize', () => {
  const clean = sanitize(sample([{ label: 'Users', value: '1,200', path: '' }]), null, null);
  assert.equal(clean.metrics.length, 1);
  assert.equal(clean.nodes[1].path, 'invented/Path.java');
  assert.equal(usable(sanitize({ nodes: [], flow: { steps: [] } }, null, null)), false);
});

test('schema is strict everywhere', () => {
  const walk = (schema) => {
    if (schema.type === 'object') {
      assert.equal(schema.additionalProperties, false);
      assert.deepEqual(schema.required, Object.keys(schema.properties));
      Object.values(schema.properties).forEach(walk);
    }
    if (schema.type === 'array') walk(schema.items);
  };
  walk(blueprintSchema());
});

test('only public github.com repository URLs are accepted', () => {
  assert.deepEqual(parseRepo('https://github.com/example-org/Sample'), {
    owner: 'example-org',
    repo: 'Sample',
  });
  assert.equal(parseRepo('https://github.com/a-b/c.d_e.git/').repo, 'c.d_e');
  assert.equal(parseRepo('https://www.github.com/org/repo/tree/main/src').repo, 'repo');
  for (const bad of [
    'http://github.com/a/b',
    'https://gitlab.com/a/b',
    'https://github.com.evil.io/a/b',
    'https://github.com/a',
    'https://evil.io/github.com/a/b',
    null,
  ]) {
    assert.equal(parseRepo(bad), null, String(bad));
  }
});

test('descriptive files are picked and noise is skipped', () => {
  assert.equal(useful('node_modules/x/index.js'), false);
  assert.equal(useful('web/package-lock.json'), false);
  assert.equal(useful('docs/logo.png'), false);
  assert.equal(useful('src/main/java/App.java'), true);
  assert.deepEqual(
    seedFiles([
      'src/App.java',
      'README.md',
      'backend/pom.xml',
      'web/package.json',
      '.github/workflows/ci.yml',
      'a/b/c/d/e/package.json',
    ]),
    ['README.md', 'backend/pom.xml', 'web/package.json', '.github/workflows/ci.yml'],
  );
});

test('ask limits each visitor and the daily budget', () => {
  const state = newAskState();
  const now = Date.parse('2026-01-01T10:00:00Z');
  for (let i = 0; i < PER_VISITOR; i++) assert.equal(allowQuestion(state, 'a', now, 8), null);
  assert.match(allowQuestion(state, 'a', now, 8), /Too many questions/);
  assert.equal(allowQuestion(state, 'a', now + WINDOW_MS + 1, 8), null);
  assert.equal(allowQuestion(state, 'b', now, 8), null);
  assert.match(allowQuestion(state, 'c', now, 8), /Daily question limit/);
  assert.equal(allowQuestion(state, 'c', Date.parse('2026-01-02T00:00:01Z'), 8), null, 'budget resets daily');
});

test('answers keep only honest sources', () => {
  const answer = cleanAnswer(
    {
      answered: true,
      answer: ' It uses row locks. ',
      sources: [
        { kind: 'project', slug: 'sample-app', label: 'Sample App' },
        { kind: 'project', slug: 'invented', label: 'Ghost' },
        { kind: 'experience', slug: 'x', label: 'Engineer at Acme' },
        { kind: 'project', slug: 'sample-app', label: 'Sample App' },
      ],
    },
    new Set(['sample-app']),
  );
  assert.equal(answer.answer, 'It uses row locks.');
  assert.deepEqual(answer.sources, [
    { kind: 'project', slug: 'sample-app', label: 'Sample App' },
    { kind: 'experience', slug: '', label: 'Engineer at Acme' },
  ]);
  const unanswered = cleanAnswer(
    { answered: false, answer: '', sources: [{ kind: 'project', slug: 'sample-app', label: 'Sample App' }] },
    new Set(['sample-app']),
  );
  assert.equal(unanswered.answered, false);
  assert.deepEqual(unanswered.sources, []);
  assert.match(unanswered.answer, /Email/);
});

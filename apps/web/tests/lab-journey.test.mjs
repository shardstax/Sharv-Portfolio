import assert from 'node:assert/strict';
import test from 'node:test';
import { buildConstellation } from '../src/components/lab/constellation.ts';
import { journeyRoles } from '../src/components/lab/journey.ts';
import { journeyStage, roleOrbit, LabStore } from '../src/components/lab/lab-store.ts';

test('measured sections hold at viewport boundaries and transfer linearly in either direction', () => {
  const stage = (scroll) =>
    journeyStage(
      [
        { top: -scroll, height: 1200 },
        { top: 1200 - scroll, height: 800 },
        { top: 2000 - scroll, height: 1600 },
      ],
      800,
    );
  for (const [y, expected] of [
    [-10, 0],
    [0, 0],
    [400, 0],
    [600, 0.25],
    [1200, 1],
    [1600, 1.5],
    [2000, 2],
    [3000, 2],
    [800, 0.5],
  ]) {
    assert.equal(stage(y), expected);
  }
  assert.equal(journeyStage([], 800), 0);
  assert.equal(journeyStage([{ top: -800, height: 800 }], 800), 0);
});

test('the satellite meets each card at its centre even when cards have unequal heights', () => {
  const centers = [100, 500, 1100, 1260];
  const at = (y) => roleOrbit(centers.map((center) => center - y));
  assert.equal(at(-500), 0);
  centers.forEach((y, i) => assert.equal(at(y), i / 3));
  assert.equal(at(800), 0.5);
  assert.equal(at(1500), 1);
  assert.equal(roleOrbit([]), 0);
  assert.equal(roleOrbit([-2]), 0);
});

test('a highlighted star stays still after drag momentum decays', () => {
  const view = new LabStore().constellation;
  view.bind(null, 0, null);
  assert.equal(view.advance(1 / 60), false);
  view.beginDrag();
  view.dragBy(32, 0, 0.016);
  const releasedAt = view.yaw;
  assert.equal(view.advance(1 / 60), false);
  view.endDrag(true);
  assert.equal(view.advance(1 / 60), true);
  assert.ok(view.yaw > releasedAt);
  for (let i = 0; i < 180; i++) view.advance(1 / 60);
  assert.equal(view.advance(1 / 60), false);
  view.bind(null, -1, null);
  assert.equal(view.advance(1 / 60), true);
});

test('role dates order ongoing and completed work, retaining Studio order for ties', () => {
  const periods = [
    'March 2024 – Oct 2024',
    '2020 – Present',
    '2024-03 – 2024-11',
    'Spring placement',
    'Spring placement',
  ];
  const entries = periods.map((period, index) => ({
    title: String(index),
    period,
    organization: 'Studio',
    location: 'Remote',
    summary: 'Summary',
    achievements: [],
    skillIds: ['archived', 'published'],
  }));
  const roles = journeyRoles(entries, [{ skillDetails: [{ id: 'published', name: 'Tracing' }] }]);
  assert.deepEqual(
    roles.map((role) => role.entry.title),
    ['1', '2', '0', '3', '4'],
  );
  // One linked skill is too few for a graph, and field names never stand in for skills.
  assert.deepEqual(roles[0].labels, []);
  assert.equal(entries[0].period, periods[0]);
});

test('role graphs use linked skills first, then skills the role text names', () => {
  const categories = [
    {
      skillDetails: [
        { id: 'k', name: 'Kafka' },
        { id: 'r', name: 'Redis' },
        { id: 'p', name: 'PostgreSQL' },
        { id: 'c', name: 'C++' },
        { id: 'j', name: 'Java' },
      ],
    },
  ];
  const role = (fields) => ({
    title: 'Engineer',
    organization: 'Studio',
    location: 'Remote',
    period: '2024 – Present',
    summary: '',
    achievements: [],
    skillIds: [],
    ...fields,
  });
  const [linked] = journeyRoles([role({ skillIds: ['k', 'r', 'p', 'missing'] })], categories);
  assert.deepEqual(linked.labels, ['Kafka', 'Redis', 'PostgreSQL']);
  const [named] = journeyRoles(
    [
      role({
        summary: 'Moved C++ jobs onto Kafka.',
        achievements: ['Cached reads in Redis; JavaScript UI.'],
      }),
    ],
    categories,
  );
  assert.deepEqual(named.labels, ['Kafka', 'Redis', 'C++']);
  const [bare] = journeyRoles([role({ summary: 'Shipped features.' })], categories);
  assert.deepEqual(bare.labels, []);
});

test('skill stars match project tags and IDs once and retain skills without projects', () => {
  const categories = [
    { name: 'Empty', skills: [] },
    {
      name: 'Tools',
      skills: ['Trace', 'Shell', 'Queue', 'Build'],
      skillDetails: [{ id: 'id-shell', name: 'Shell' }],
    },
    { name: 'Languages', skills: ['Query'] },
  ];
  const projects = [
    { slug: 'one', title: 'One', tags: [' trace ', 'shell'], skillIds: ['id-shell'] },
    { slug: 'two', title: 'Two', tags: ['TRACE'], skillIds: ['id-shell'] },
  ];
  const { clusters, stars } = buildConstellation(categories, projects);
  assert.deepEqual(
    clusters.map((cluster) => cluster.name),
    ['Tools', 'Languages'],
  );
  assert.deepEqual(
    stars.map((star) => star.projects.map((project) => project.slug)),
    [['one', 'two'], ['one', 'two'], [], [], []],
  );
  assert.equal(clusters[0].stars.filter((star) => star.primary).length, 3);
  assert.equal(new Set(stars.map((star) => star.index)).size, stars.length);
  for (const star of stars) {
    assert.ok(Math.abs(Math.hypot(...star.point) - 1) < 1e-6);
    const center = clusters[star.group].center;
    assert.ok(star.point.reduce((dot, value, axis) => dot + value * center[axis], 0) > 0.5);
  }
  assert.deepEqual(buildConstellation([], []), { clusters: [], stars: [] });
});

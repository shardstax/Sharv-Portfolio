import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  commitSubject,
  githubUsernameFromProfile,
  summarizeGitHubEvents,
} from '../src/server/github-pulse-core.ts';

const now = Date.parse('2026-06-30T12:00:00Z');
const username = 'octocat';
const head = '7a8f3ac80e2ad2f6842cb86f576d4bfe2c03e300';

function push(at, payload, repo = 'octocat/hello-world') {
  return {
    type: 'PushEvent',
    actor: { login: username },
    repo: { name: repo, url: `https://api.github.com/repos/${repo}` },
    payload: { ref: 'refs/heads/main', head, ...payload },
    public: true,
    created_at: at,
  };
}

test('GitHub pulse counts commits from legacy pushes and selects the latest subject', () => {
  const older = push('2026-06-30T08:30:00Z', {}, 'octocat/archive');
  const newer = push('2026-06-30T11:45:00Z', {
    size: 3,
    commits: [
      { sha: 'b3b2ce2c711eec23d0ac754978d3983c843649d6', message: 'Add settings' },
      { sha: head, message: '  Add the work card\r\n\r\nInclude a cover.  ' },
    ],
  });
  const { summary, latestCommitPath } = summarizeGitHubEvents(username, [older, newer], now);
  assert.deepEqual(summary, {
    enabled: true,
    username,
    days: [...Array(29).fill(0), 3],
    pushes: 3,
    latest: {
      repo: 'octocat/hello-world',
      message: 'Add the work card',
      url: 'https://github.com/octocat/hello-world',
      at: '2026-06-30T11:45:00.000Z',
    },
  });
  assert.equal(latestCommitPath, null);
});

test('GitHub pulse buckets modern events in UTC and requests only the latest head', () => {
  const events = [
    push('2026-06-30T10:00:00Z', { repository_id: 1296269, push_id: 10115855396 }),
    push('2026-06-29T23:59:59Z', { head: '883efe034920928c47fe18598c01249d1a9fdabd' }, 'octocat/archive'),
    push('2026-06-01T00:00:00Z', {}),
    push('2026-05-31T23:59:59Z', {}),
    push('2026-06-30T13:00:00Z', {}),
    { ...push('2026-06-30T11:00:00Z', {}), type: 'WatchEvent', payload: { action: 'started' } },
    { ...push('2026-06-30T11:00:00Z', {}), public: false },
  ];
  const { summary, latestCommitPath } = summarizeGitHubEvents(username, events, now);
  assert.deepEqual(summary.days, [1, ...Array(27).fill(0), 1, 1]);
  assert.equal(summary.pushes, 3);
  assert.equal(summary.latest.at, '2026-06-30T10:00:00.000Z');
  assert.equal(summary.latest.message, '');
  assert.equal(latestCommitPath, `/repos/octocat/hello-world/commits/${head}`);
});

test('GitHub pulse has 30 empty days when there are no eligible pushes', () => {
  for (const events of [[], [null, push('invalid', {}), push('2026-06-30T00:00:00Z', {}, 'bad/..')]]) {
    const { summary, latestCommitPath } = summarizeGitHubEvents(username, events, now);
    assert.deepEqual(summary.days, Array(30).fill(0));
    assert.equal(summary.pushes, 0);
    assert.equal(summary.latest, null);
    assert.equal(latestCommitPath, null);
  }
});

test('an empty legacy commit list does not trigger a head lookup', () => {
  const { summary, latestCommitPath } = summarizeGitHubEvents(
    username,
    [push('2026-06-30T00:00:00Z', { commits: [] })],
    now,
  );
  assert.equal(summary.pushes, 0);
  assert.equal(summary.latest.message, '');
  assert.equal(latestCommitPath, null);
});

test('commit subjects are kept to one line and truncated without splitting characters', () => {
  const character = '𐐷';
  assert.equal(commitSubject(`${character.repeat(91)}\nDetails`), character.repeat(89) + '…');
  assert.equal(commitSubject(null), '');
});

test('derives a GitHub username from the profile link or a matching social link', () => {
  const socialLinks = [
    { url: 'https://github.com.evil.example/false-account' },
    { url: 'https://github.com/' },
    { url: 'https://github.com/another-account/?tab=repositories' },
  ];
  assert.equal(
    githubUsernameFromProfile({ github: 'https://github.com/OctoCat/project', socialLinks }),
    'OctoCat',
  );
  assert.equal(githubUsernameFromProfile({ github: 'broken', socialLinks }), 'another-account');
  assert.equal(githubUsernameFromProfile({ github: 'https://example.com/octocat' }), '');
});

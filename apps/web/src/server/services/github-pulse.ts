import 'server-only';
import {
  commitSubject,
  githubUsernameFromProfile,
  summarizeGitHubEvents,
  type GitHubPulsePlace,
  type GitHubPulseSummary,
} from '../github-pulse-core';
import { ApiError } from '../http';
import { publishedProfile, publishedSiteConfig } from './content';

const FRESH_MS = 30 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const disabled = { enabled: false } as const;

type CacheEntry = {
  username: string;
  summary: GitHubPulseSummary | null;
  refreshAt: number;
  pending?: Promise<GitHubPulseSummary | null>;
};

// Both placements use the same published username.
let cached: CacheEntry | undefined;

async function github(path: string, signal: AbortSignal): Promise<unknown> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const response = await fetch('https://api.github.com' + path, {
    cache: 'no-store',
    headers: {
      'User-Agent': 'portfolio-github-pulse',
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal,
  });
  if (!response.ok) throw new Error('GitHub is unavailable');
  return response.json();
}

async function fetchSummary(username: string) {
  const signal = AbortSignal.timeout(6_000);
  const events = await github(`/users/${encodeURIComponent(username)}/events/public?per_page=100`, signal);
  if (!Array.isArray(events)) throw new Error('GitHub returned an invalid event list');

  const { summary, latestCommitPath } = summarizeGitHubEvents(username, events, Date.now());
  if (summary.latest && latestCommitPath) {
    const detail = (await github(latestCommitPath, signal).catch(() => null)) as {
      commit?: { message?: unknown };
    } | null;
    summary.latest.message = commitSubject(detail?.commit?.message);
  }
  return summary;
}

async function refresh(entry: CacheEntry, username: string) {
  try {
    entry.summary = await fetchSummary(username);
    entry.refreshAt = Date.now() + FRESH_MS;
  } catch {
    entry.refreshAt = Date.now() + RETRY_MS;
  } finally {
    entry.pending = undefined;
  }
  return entry.summary;
}

export async function publishedGitHubPulse(place: GitHubPulsePlace) {
  const { githubPulse } = await publishedSiteConfig();
  if (!githubPulse[place]) return disabled;

  let username = githubPulse.username;
  if (!username) {
    try {
      username = githubUsernameFromProfile(await publishedProfile());
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }
  if (!username) return disabled;

  const key = username.toLowerCase();
  if (cached?.username !== key) cached = { username: key, summary: null, refreshAt: 0 };
  if (Date.now() < cached.refreshAt) return cached.summary ?? disabled;
  cached.pending ??= refresh(cached, username);
  return (await cached.pending) ?? disabled;
}

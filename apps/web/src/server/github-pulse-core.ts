export type GitHubPulsePlace = 'lab' | 'site';

export type GitHubPulseSummary = {
  enabled: true;
  username: string;
  days: number[];
  pushes: number;
  latest: { repo: string; message: string; url: string; at: string } | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = 30;
const USERNAME = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;

export function isGitHubUsername(username: string) {
  return USERNAME.test(username);
}

export function githubUsernameFromProfile({
  github,
  socialLinks,
}: {
  github?: string | null;
  socialLinks?: { url: string }[] | null;
}) {
  for (const link of [github, ...(socialLinks ?? []).map(({ url }) => url)]) {
    if (!link) continue;
    try {
      const url = new URL(link);
      if (url.protocol !== 'https:' || !['github.com', 'www.github.com'].includes(url.hostname)) continue;
      const username = decodeURIComponent(url.pathname.split('/')[1] ?? '');
      if (isGitHubUsername(username)) return username;
    } catch {
      continue;
    }
  }
  return '';
}

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object') return value as Record<string, unknown>;
}

export function commitSubject(message: unknown) {
  if (typeof message !== 'string') return '';
  const firstLine = message.split(/\r\n?|\n/, 1)[0].trim();
  const characters = [...firstLine];
  return characters.length > 90 ? characters.slice(0, 89).join('').trimEnd() + '…' : firstLine;
}

export function summarizeGitHubEvents(username: string, events: unknown[], now: number) {
  const days = Array<number>(DAYS).fill(0);
  const firstDay = Math.floor(now / DAY_MS) - (DAYS - 1);
  let latest: GitHubPulseSummary['latest'] = null;
  let latestAt = -Infinity;
  let latestCommitPath: string | null = null;

  for (const item of events) {
    const event = record(item);
    if (event?.type !== 'PushEvent' || event.public === false || typeof event.created_at !== 'string')
      continue;
    const at = Date.parse(event.created_at);
    const day = Math.floor(at / DAY_MS) - firstDay;
    if (!Number.isFinite(at) || at > now || day < 0) continue;

    const repo = record(event.repo)?.name;
    if (typeof repo !== 'string' || !/^[\w-]+\/[\w.-]+$/.test(repo) || /\/\.{1,2}$/.test(repo)) continue;

    const payload = record(event.payload);
    const commits: unknown[] | null = Array.isArray(payload?.commits) ? payload.commits : null;
    days[day] += commits?.length ?? 1;
    if (at <= latestAt) continue;

    const repoPath = repo.split('/').map(encodeURIComponent).join('/');
    const head = payload?.head;
    latestAt = at;
    latest = {
      repo,
      message: commitSubject(record(commits?.at(-1))?.message),
      url: `https://github.com/${repoPath}`,
      at: new Date(at).toISOString(),
    };
    latestCommitPath =
      !commits && typeof head === 'string' && /^[a-f\d]{40}$/i.test(head)
        ? `/repos/${repoPath}/commits/${head}`
        : null;
  }

  const summary: GitHubPulseSummary = {
    enabled: true,
    username,
    days,
    pushes: days.reduce((total, count) => total + count, 0),
    latest,
  };
  return { summary, latestCommitPath };
}

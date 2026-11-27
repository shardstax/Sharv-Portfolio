/*
 * Pure blueprint logic (no I/O): sanitizing AI or owner input, metric verification,
 * repository URL parsing and file selection. Unit-tested in tests/blueprint-core.test.mjs.
 */

export type Node = { id: string; label: string; kind: string; detail: string; path: string };
export type Edge = { from: string; to: string; label: string };
export type Step = { label: string; node: string; detail: string; weight: number; path: string };
export type Decision = { question: string; answer: string; tradeoff: string; path: string };
export type Metric = { label: string; value: string; path: string };
export type BlueprintData = {
  headline: string;
  highlights: string[];
  nodes: Node[];
  edges: Edge[];
  flow: { name: string; steps: Step[] };
  decisions: Decision[];
  metrics: Metric[];
  stack: string[];
};

export const KINDS = [
  'client',
  'gateway',
  'service',
  'worker',
  'database',
  'cache',
  'queue',
  'storage',
  'external',
  'model',
];
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const PATH = /^[A-Za-z0-9._@()[\] +/-]{1,300}$/;

const str = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v));
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export function clip(value: unknown, max: number) {
  const text = str(value)
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .trim();
  return text.length > max ? text.slice(0, max - 1).trim() + '…' : text;
}

function path(value: unknown, known: Set<string> | null) {
  const p = clip(value, 300);
  if (!p || p.includes('..') || p.startsWith('/') || !PATH.test(p)) return '';
  return known === null || known.has(p) ? p : '';
}

/** A metric survives only when its exact value is printed in the cited source file. */
export function verified(metric: Metric, files: Record<string, string>) {
  if (!metric.path) return false;
  const content = files[metric.path];
  if (content === undefined) return false;
  const haystack = content.replace(/\s+/g, ' ').toLowerCase();
  const needle = metric.value.replace(/\s+/g, ' ').toLowerCase();
  return /\d/.test(needle) && haystack.includes(needle);
}

/**
 * Normalizes a blueprint and drops anything that does not hold together.
 * known: when non-null, file paths must exist in the repository tree.
 * files: when non-null, every metric value must appear verbatim in the file it cites.
 */
export function sanitize(
  input: unknown,
  known: Set<string> | null,
  files: Record<string, string> | null,
): BlueprintData {
  const raw = obj(input);
  const nodes: Node[] = [];
  const ids = new Set<string>();
  for (const n of arr<unknown>(raw.nodes).map(obj)) {
    const id = clip(n.id, 40)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!ID.test(id) || ids.has(id)) continue;
    const label = clip(n.label, 32);
    if (!label) continue;
    ids.add(id);
    nodes.push({
      id,
      label,
      kind: KINDS.includes(str(n.kind)) ? str(n.kind) : 'service',
      detail: clip(n.detail, 160),
      path: path(n.path, known),
    });
    if (nodes.length === 10) break;
  }
  const edges: Edge[] = [];
  const seen = new Set<string>();
  for (const e of arr<unknown>(raw.edges).map(obj)) {
    const from = str(e.from),
      to = str(e.to);
    if (!ids.has(from) || !ids.has(to) || from === to || seen.has(from + '>' + to)) continue;
    seen.add(from + '>' + to);
    edges.push({ from, to, label: clip(e.label, 28) });
    if (edges.length === 16) break;
  }
  const flow = obj(raw.flow);
  const steps: Step[] = [];
  for (const s of arr<unknown>(flow.steps).map(obj)) {
    const label = clip(s.label, 40);
    if (!label) continue;
    const weight = Math.trunc(Number(s.weight)) || 0;
    steps.push({
      label,
      node: ids.has(str(s.node)) ? str(s.node) : '',
      detail: clip(s.detail, 240),
      weight: Math.max(1, Math.min(10, weight)),
      path: path(s.path, known),
    });
    if (steps.length === 8) break;
  }
  const decisions = arr<unknown>(raw.decisions)
    .map(obj)
    .map((d) => ({
      question: clip(d.question, 120),
      answer: clip(d.answer, 360),
      tradeoff: clip(d.tradeoff, 240),
      path: path(d.path, known),
    }))
    .filter((d) => d.question && d.answer)
    .slice(0, 4);
  const metrics = arr<unknown>(raw.metrics)
    .map(obj)
    .map((m) => ({ label: clip(m.label, 72), value: clip(m.value, 40), path: path(m.path, known) }))
    .filter((m) => m.label && m.value && (files === null || verified(m, files)))
    .slice(0, 4);
  const stack = [
    ...new Set(
      arr<unknown>(raw.stack)
        .map((s) => clip(s, 32))
        .filter(Boolean),
    ),
  ].slice(0, 14);
  const highlights = arr<unknown>(raw.highlights)
    .map((h) => clip(h, 100))
    .filter(Boolean)
    .slice(0, 3);
  return {
    headline: clip(raw.headline, 240),
    highlights,
    nodes,
    edges,
    flow: { name: clip(flow.name, 60), steps },
    decisions,
    metrics,
    stack,
  };
}

export const usable = (b: BlueprintData) => b.nodes.length >= 2 && b.flow.steps.length >= 2;

// ---------------------------------------------------------------- repositories

const REPO_URL =
  /^https:\/\/(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?(?:[/?#].*)?$/;

export function parseRepo(url: unknown): { owner: string; repo: string } | null {
  const match = REPO_URL.exec(str(url).trim());
  return match ? { owner: match[1], repo: match[2] } : null;
}
export const repoWebUrl = (url: unknown) => {
  const r = parseRepo(url);
  return r ? `https://github.com/${r.owner}/${r.repo}` : null;
};

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'target',
  'vendor',
  '.next',
  '__pycache__',
  'venv',
  '.venv',
  'coverage',
  '.idea',
  '.vscode',
  'out',
  '.gradle',
  'bin',
  'obj',
]);
const BINARY =
  /\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|tar|jar|war|class|woff2?|ttf|eot|mp4|mov|mp3|wav|h5|hdf5|nc|npz|npy|pkl|bin|exe|dll|so|dylib|db|sqlite|parquet|tif|tiff)$/i;
const NOISE =
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock|go\.sum|.*\.min\.(js|css)|.*\.map)$/i;
const MANIFESTS = new Set([
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'go.mod',
  'Cargo.toml',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yml',
  'compose.yaml',
  'Dockerfile',
  'application.yml',
  'application.yaml',
  'application.properties',
  'settings.gradle',
  'Makefile',
]);

export function useful(p: string) {
  if (!p.trim() || p.length > 300 || p.includes('..')) return false;
  if (p.split('/').some((part) => SKIP_DIRS.has(part))) return false;
  return !BINARY.test(p) && !NOISE.test(p);
}

const depth = (p: string) => p.split('/').length - 1;

/** Picks the README, build manifests and CI workflows that describe the project's shape. */
export function seedFiles(paths: string[]) {
  const picks: string[] = [];
  const readme =
    paths.find((p) => /^README(\.[a-z]+)?$/i.test(p)) ?? paths.find((p) => /(^|\/)README\.md$/i.test(p));
  if (readme) picks.push(readme);
  paths
    .filter((p) => MANIFESTS.has(p.slice(p.lastIndexOf('/') + 1)) && depth(p) <= 3)
    .sort((a, b) => depth(a) - depth(b))
    .slice(0, 9)
    .forEach((p) => picks.push(p));
  paths
    .filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p))
    .slice(0, 2)
    .forEach((p) => picks.push(p));
  return [...new Set(picks)];
}

// ---------------------------------------------------------------- JSON schema for strict structured output

type Schema = Record<string, unknown>;
export const object = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const string = (description: string): Schema => ({ type: 'string', description });
const integer = (description: string): Schema => ({ type: 'integer', description });
export const bool = (description: string): Schema => ({ type: 'boolean', description });
export const array = (items: Schema, description: string): Schema => ({ type: 'array', items, description });
export const oneOf = (values: string[], description: string): Schema => ({
  type: 'string',
  enum: values,
  description,
});

export function blueprintSchema(): Schema {
  const filePath = string(
    'Repository-relative file path that supports this item, copied exactly from the file list, or empty string.',
  );
  return object({
    headline: string('One sentence describing what the system is, technically.'),
    highlights: array(
      string(
        'A short outcome-focused line, at most 10 words, e.g. Zero double bookings under concurrent load.',
      ),
      'Exactly 3 lines a recruiter skimming a project card would care about: what it achieves, not how. Only claims the files support.',
    ),
    nodes: array(
      object({
        id: string('Short kebab-case id, unique, e.g. booking-api.'),
        label: string('Display name, at most 3 words, e.g. Booking API.'),
        kind: oneOf(KINDS, 'Component category.'),
        detail: string('One factual sentence about what this component does in this repository.'),
        path: filePath,
      }),
      '3 to 9 architecture components that really exist in the repository.',
    ),
    edges: array(
      object({
        from: string('Source node id.'),
        to: string('Target node id.'),
        label: string('1-3 word interaction, e.g. publishes events.'),
      }),
      'Connections between nodes.',
    ),
    flow: object({
      name: string('Name of the single most representative request or data flow, e.g. Booking a room.'),
      steps: array(
        object({
          label: string('Operation name in code style, e.g. inventory.hold or POST /bookings.'),
          node: string('Id of the node that performs this step.'),
          detail: string('What happens and why, one sentence.'),
          weight: integer(
            'Relative cost or duration of this step from 1 (trivial) to 10 (dominant). An estimate, not a measurement.',
          ),
          path: filePath,
        }),
        '3 to 7 steps in execution order.',
      ),
    }),
    decisions: array(
      object({
        question: string(
          'A design question phrased the way an interviewer would ask it, e.g. Why row locks instead of optimistic locking?',
        ),
        answer: string('The choice made in this repository and the reason, 1-2 sentences.'),
        tradeoff: string('What this choice costs or risks, one sentence.'),
        path: filePath,
      }),
      '2 to 4 notable engineering decisions visible in the code.',
    ),
    metrics: array(
      object({
        label: string('What is measured, e.g. p95 latency under load.'),
        value: string('The value exactly as printed in the cited file, e.g. 84ms.'),
        path: filePath,
      }),
      'Only numbers literally printed in the provided files (benchmarks, load tests, README). Usually empty.',
    ),
    stack: array(string('Technology name.'), 'Main technologies, most important first.'),
  });
}

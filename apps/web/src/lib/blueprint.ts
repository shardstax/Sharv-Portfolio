import type { Blueprint, BlueprintKind, ProjectDetail, PublicBlueprint } from './types';

export type ResolvedBlueprint = {
  blueprint: Blueprint;
  source: 'repository' | 'derived';
  commit: string | null;
  repository: string | null;
};

const KNOWN: [RegExp, BlueprintKind, string?][] = [
  [/^(react|next\.?js|vue|angular|svelte|vite)$/i, 'client', 'Web client'],
  [
    /^(spring boot|fastapi|express|nestjs|django|flask|laravel|cakephp|rails|gin|fiber|node\.?js|\.net|asp\.net)$/i,
    'service',
  ],
  [/^(postgresql|postgres|mysql|mariadb|mongodb|sqlite|dynamodb|cassandra)$/i, 'database'],
  [/^(redis|memcached)$/i, 'cache'],
  [/^(kafka|rabbitmq|sqs|nats|pulsar)$/i, 'queue'],
  [/^(s3|aws s3|minio|hdf5|gcs)$/i, 'storage'],
  [/^(openai api|openai|spring ai|llm|langchain|anthropic)$/i, 'model'],
  [/^(stripe|twilio|nisar|earthdata|sendgrid|github api)$/i, 'external'],
];
const LANGUAGES = /^(java|python|php|go|golang|rust|kotlin|c#|ruby)$/i;

const VERB: Record<BlueprintKind, string> = {
  client: 'request',
  gateway: 'route',
  service: 'handle',
  worker: 'process',
  database: 'query',
  cache: 'lookup',
  queue: 'publish',
  storage: 'read',
  external: 'call',
  model: 'prompt',
};

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'node';

/** Builds a plausible system shape purely from a project's declared stack. Used until a repository blueprint is published. */
function deriveBlueprint(project: ProjectDetail): Blueprint {
  const nodes: Blueprint['nodes'] = [];
  const add = (label: string, kind: BlueprintKind) => {
    const id = kind === 'client' ? 'client' : slug(label);
    if (!nodes.some((node) => node.id === id)) nodes.push({ id, label, kind, detail: '', path: '' });
  };
  for (const tag of project.tags) {
    const match = KNOWN.find(([pattern]) => pattern.test(tag.trim()));
    if (match) add(match[2] ?? tag, match[1]);
  }
  if (!nodes.some((node) => node.kind === 'service')) {
    const language = project.tags.find((tag) => LANGUAGES.test(tag));
    nodes.push({
      id: 'service',
      label: language ? `${language} service` : 'Service',
      kind: 'service',
      detail: '',
      path: '',
    });
  }
  if (!nodes.some((node) => node.kind === 'client'))
    nodes.unshift({ id: 'client', label: 'Client', kind: 'client', detail: '', path: '' });
  const service = nodes.find((node) => node.kind === 'service')!;
  const client = nodes.find((node) => node.kind === 'client')!;
  const downstream = nodes.filter((node) => node !== service && node !== client);
  const edges = [
    { from: client.id, to: service.id, label: 'HTTP' },
    ...downstream.map((node) => ({ from: service.id, to: node.id, label: VERB[node.kind] })),
  ];
  const steps = [
    { label: 'request', node: client.id, detail: '', weight: 2, path: '' },
    {
      label: `${service.label.toLowerCase().replace(/\s+/g, '.')}.handle`,
      node: service.id,
      detail: '',
      weight: 3,
      path: '',
    },
    ...downstream.slice(0, 4).map((node) => ({
      label: `${VERB[node.kind]} ${node.label}`,
      node: node.id,
      detail: '',
      weight: node.kind === 'model' || node.kind === 'external' ? 5 : 3,
      path: '',
    })),
    { label: 'response', node: client.id, detail: '', weight: 1, path: '' },
  ];
  return {
    headline: project.summary,
    nodes: nodes.slice(0, 8),
    edges,
    flow: { name: `${project.title} request path`, steps },
    decisions: [],
    metrics: [],
    stack: project.tags,
  };
}

export function resolveBlueprint(project: ProjectDetail, published?: PublicBlueprint): ResolvedBlueprint {
  if (published && published.blueprint.nodes.length >= 2) {
    return {
      blueprint: published.blueprint,
      source: 'repository',
      commit: published.commit,
      repository: published.repository ?? project.sourceUrl,
    };
  }
  return {
    blueprint: deriveBlueprint(project),
    source: 'derived',
    commit: null,
    repository: project.sourceUrl,
  };
}

export function codeLink(resolved: ResolvedBlueprint, path: string) {
  if (!path || !resolved.repository) return null;
  return `${resolved.repository}/blob/${resolved.commit ?? 'HEAD'}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

// ---------------------------------------------------------------------------- layout

const RANK: Record<BlueprintKind, number> = {
  client: 0,
  gateway: 1,
  service: 2,
  worker: 3,
  model: 4,
  queue: 4,
  cache: 4,
  database: 4,
  storage: 4,
  external: 4,
};

export type PlacedNode = Blueprint['nodes'][number] & { x: number; y: number; column: number };
export type Layout = {
  width: number;
  height: number;
  nodeW: number;
  nodeH: number;
  nodes: PlacedNode[];
  edges: { from: string; to: string; label: string; d: string }[];
  packet: { d: string; hits: { id: string; at: number }[] } | null;
};

/** Column layout by component kind with orthogonal connectors whose lengths are exact, so animation timing can be computed. */
export function layoutBlueprint(blueprint: Blueprint, width = 640, height = 360): Layout {
  const used = [...new Set(blueprint.nodes.map((node) => RANK[node.kind] ?? 2))].sort((a, b) => a - b);
  const columns = used.map((rank) => blueprint.nodes.filter((node) => (RANK[node.kind] ?? 2) === rank));
  const nodeW = Math.min(136, (width - 40) / Math.max(columns.length, 1) - 26);
  const nodeH = 38;
  const padX = 20 + nodeW / 2;
  const step = columns.length > 1 ? (width - padX * 2) / (columns.length - 1) : 0;
  const nodes: PlacedNode[] = [];
  columns.forEach((members, column) => {
    const gap = Math.min(70, (height - 40) / Math.max(members.length, 1));
    const top = height / 2 - (gap * (members.length - 1)) / 2;
    members.forEach((node, row) =>
      nodes.push({
        ...node,
        column,
        x: columns.length > 1 ? padX + step * column : width / 2,
        y: top + gap * row,
      }),
    );
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));

  const route = (a: PlacedNode, b: PlacedNode) => {
    if (a.column === b.column) {
      const down = b.y > a.y;
      const y1 = a.y + (down ? nodeH / 2 : -nodeH / 2);
      const y2 = b.y + (down ? -nodeH / 2 : nodeH / 2);
      const side = a.x + nodeW / 2 + 12;
      return {
        points: [
          [a.x + nodeW / 2, a.y],
          [side, a.y],
          [side, b.y],
          [b.x + nodeW / 2, b.y],
        ] as [number, number][],
        y1,
        y2,
      };
    }
    const forward = b.column > a.column;
    const x1 = a.x + (forward ? nodeW / 2 : -nodeW / 2);
    const x2 = b.x + (forward ? -nodeW / 2 : nodeW / 2);
    const mid = (x1 + x2) / 2;
    return {
      points: [
        [x1, a.y],
        [mid, a.y],
        [mid, b.y],
        [x2, b.y],
      ] as [number, number][],
    };
  };
  const toPath = (points: [number, number][]) =>
    'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');

  const edges = blueprint.edges.flatMap((edge) => {
    const a = byId.get(edge.from),
      b = byId.get(edge.to);
    return a && b ? [{ ...edge, d: toPath(route(a, b).points) }] : [];
  });

  // The packet walks the flow: node centre -> connector -> next node centre, so its timing matches node highlights.
  const visits = blueprint.flow.steps
    .map((s) => byId.get(s.node))
    .filter((node): node is PlacedNode => !!node)
    .filter((node, i, all) => i === 0 || all[i - 1].id !== node.id);
  let packet: Layout['packet'] = null;
  if (visits.length >= 2) {
    const points: [number, number][] = [[visits[0].x, visits[0].y]];
    const hits: { id: string; at: number }[] = [{ id: visits[0].id, at: 0 }];
    let length = 0;
    const push = (point: [number, number]) => {
      const [px, py] = points[points.length - 1];
      length += Math.abs(point[0] - px) + Math.abs(point[1] - py);
      points.push(point);
    };
    for (let i = 1; i < visits.length; i++) {
      route(visits[i - 1], visits[i]).points.forEach(push);
      push([visits[i].x, visits[i].y]);
      hits.push({ id: visits[i].id, at: length });
    }
    packet = {
      d: toPath(points),
      hits: hits.map((hit) => ({ id: hit.id, at: length ? hit.at / length : 0 })),
    };
  }
  return { width, height, nodeW, nodeH, nodes, edges, packet };
}

export const KIND_GLYPH: Record<BlueprintKind, string> = {
  client: '▭',
  gateway: '⇄',
  service: '◆',
  worker: '⚙',
  database: '⛁',
  cache: 'ϟ',
  queue: '≋',
  storage: '▤',
  external: '↗',
  model: '✦',
};

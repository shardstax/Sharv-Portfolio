import 'server-only';
import { migrate } from './db';
import {
  checkCsrf,
  clearedCookie,
  csrfFor,
  CSRF_HEADER,
  loadSession,
  login,
  logout,
  requireOwner,
  sessionCookie,
  type Session,
} from './auth';
import {
  ApiError,
  clientIp,
  errorResponse,
  fail,
  intParam,
  json,
  noContent,
  readJson,
  uuidParam,
} from './http';
import { loginSchema, validate } from './validation';
import * as content from './services/content';
import * as projects from './services/projects';
import * as sections from './services/sections';
import * as media from './services/media';
import * as misc from './services/misc';
import * as ai from './services/ai';
import * as insights from './services/insights';
import * as lab from './services/lab';
import { publishedGitHubPulse } from './services/github-pulse';

type Ctx = {
  request: Request;
  url: URL;
  params: string[];
  session: Session | null;
  owner: () => { userId: string; email: string };
};
type Handler = (ctx: Ctx) => Promise<Response>;
type Route = {
  method: string;
  pattern: string[];
  access: 'public' | 'owner';
  csrf: boolean;
  handler: Handler;
};

const routes: Route[] = [];
function route(
  method: string,
  path: string,
  access: Route['access'],
  handler: Handler,
  csrf = method !== 'GET',
) {
  routes.push({ method, pattern: path.split('/').filter(Boolean), access, csrf, handler });
}

const body = async (request: Request) => (await readJson(request)) as Record<string, unknown>;
function versionOf(value: unknown) {
  const version = typeof value === 'number' ? value : 0;
  if (!Number.isInteger(version) || version < 1)
    throw new ApiError(400, '', { version: 'must be greater than or equal to 1' });
  return version;
}
function requireObject(value: unknown, field: string) {
  if (value === null || value === undefined || typeof value !== 'object')
    throw new ApiError(400, '', { [field]: 'must not be null' });
  return value;
}

// ---------------------------------------------------------------- public
route('GET', 'health', 'public', async () => json({ status: 'ok' }));
route('GET', 'public/profile', 'public', async () => json(await content.publishedProfile()));
route('GET', 'public/site-config', 'public', async () => json(await content.publishedSiteConfig()));
route('GET', 'public/lab', 'public', async () => json(await lab.publishedLab()));
route('GET', 'public/github-pulse', 'public', async ({ url }) => {
  const place = url.searchParams.get('place');
  if (place !== 'lab' && place !== 'site') throw new ApiError(400, 'Place must be lab or site');
  return json(await publishedGitHubPulse(place), 200, { 'Cache-Control': 'public, max-age=300' });
});
route('GET', 'public/projects', 'public', async () => json(await projects.publishedProjects()));
route('GET', 'public/projects/:slug', 'public', async ({ params }) =>
  json(await projects.publishedProject(params[0])),
);
route('GET', 'public/sections', 'public', async () => json(await sections.allPublished()));
route('GET', 'public/skill-categories', 'public', async () => json(await sections.publishedCategories()));
route('GET', 'public/skills', 'public', async () => json(await sections.publishedSkills()));
route('GET', 'public/journal', 'public', async ({ url }) =>
  json(await misc.journalPage(intParam(url, 'page', 0), intParam(url, 'size', 12))),
);
route('GET', 'public/journal/:slug', 'public', async ({ params }) =>
  json(await misc.journalArticle(params[0])),
);
route('GET', 'public/constellation', 'public', async () => json(await misc.constellation()));
route('GET', 'public/sitemap-data', 'public', async () => json(await misc.sitemapData()));
route('GET', 'public/blueprints', 'public', async () => json(await ai.publishedBlueprints()));
route('GET', 'public/media/:id', 'public', async ({ params }) => {
  const id = uuidParam(params[0]);
  if (!(await media.isPublished(id))) fail(404);
  return media.mediaFile(id, true);
});
route('GET', 'public/ask', 'public', async () => json({ enabled: ai.askEnabled() }));
route(
  'POST',
  'public/ask',
  'public',
  async ({ request }) => {
    const b = await body(request);
    const answer = await ai.answerQuestion(b.question, clientIp(request), b.history);
    await insights.record(request, 'ask', { target: b.question });
    return json(answer);
  },
  false,
);
route(
  'POST',
  'public/track',
  'public',
  async ({ request }) => {
    await insights.track(request, await body(request));
    return noContent();
  },
  false,
);
route(
  'POST',
  'public/contact',
  'public',
  async ({ request }) => {
    await insights.submitContact(request, await body(request));
    return json({ ok: true });
  },
  false,
);

// ---------------------------------------------------------------- auth
route('GET', 'auth/csrf', 'public', async ({ request }) => {
  const session = await csrfFor(request);
  return json(
    { token: session.csrf, headerName: CSRF_HEADER },
    200,
    session.cookie ? { 'Set-Cookie': sessionCookie(session.cookie) } : {},
  );
});
route('POST', 'auth/login', 'public', async ({ request, session }) => {
  const input = validate(loginSchema, await body(request));
  const result = await login(session!, input.email, input.password, clientIp(request));
  if (result === 'limited') return json({}, 429);
  if (result === 'invalid') return json({ message: 'Invalid credentials' }, 401);
  return json({ email: result.email }, 200, { 'Set-Cookie': sessionCookie(result.cookie!) });
});
route('GET', 'auth/me', 'owner', async ({ owner }) => json({ email: owner().email }));
route('POST', 'auth/logout', 'owner', async ({ session }) => {
  await logout(session!);
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': clearedCookie(), 'Cache-Control': 'no-store' },
  });
});

// ---------------------------------------------------------------- studio: profile & settings
route('GET', 'admin/profile', 'owner', async () => json(await content.profileDraft()));
route('PUT', 'admin/profile', 'owner', async ({ request, owner }) => {
  const b = await body(request);
  return json(
    await content.saveProfile(requireObject(b.profile, 'profile'), versionOf(b.version), owner().email),
  );
});
route('POST', 'admin/profile/publish', 'owner', async ({ request, owner }) =>
  json(await content.publishProfile(versionOf((await body(request)).version), owner().email)),
);
route('GET', 'admin/site-config', 'owner', async () => json(await content.siteConfigDraft()));
route('PUT', 'admin/site-config', 'owner', async ({ request, owner }) => {
  const b = await body(request);
  return json(
    await content.saveSiteConfig(requireObject(b.config, 'config'), versionOf(b.version), owner().email),
  );
});
route('POST', 'admin/site-config/publish', 'owner', async ({ request, owner }) =>
  json(await content.publishSiteConfig(versionOf((await body(request)).version), owner().email)),
);
route('GET', 'admin/lab', 'owner', async () => json(await lab.labDraft()));
route('PUT', 'admin/lab', 'owner', async ({ request, owner }) => {
  const b = await body(request);
  return json(await lab.saveLab(requireObject(b?.lab, 'lab'), versionOf(b?.version), owner().email));
});
route('POST', 'admin/lab/publish', 'owner', async ({ request, owner }) =>
  json(await lab.publishLab(versionOf((await body(request))?.version), owner().email)),
);
route('POST', 'admin/lab/depth-map', 'owner', async ({ request, owner }) =>
  json(await ai.createDepthMap(await body(request), owner().email), 201),
);

// ---------------------------------------------------------------- studio: projects & blueprints
route('GET', 'admin/projects', 'owner', async ({ url }) =>
  json(
    await projects.projectDrafts(
      intParam(url, 'page', 0),
      url.searchParams.get('search') ?? '',
      url.searchParams.get('sort') ?? 'order',
    ),
  ),
);
route('POST', 'admin/projects', 'owner', async ({ request, owner }) =>
  json(await projects.createProject(await body(request), owner().email), 201),
);
route('GET', 'admin/projects/:id', 'owner', async ({ params }) =>
  json(await projects.projectDraft(uuidParam(params[0]))),
);
route('PUT', 'admin/projects/:id', 'owner', async ({ request, params, owner }) => {
  const b = await body(request);
  return json(
    await projects.saveProject(
      uuidParam(params[0]),
      requireObject(b.project, 'project'),
      versionOf(b.version),
      owner().email,
    ),
  );
});
route('GET', 'admin/projects/:id/blueprint', 'owner', async ({ params }) =>
  json(await ai.blueprintView(uuidParam(params[0]))),
);
route('PUT', 'admin/projects/:id/blueprint', 'owner', async ({ request, params, owner }) =>
  json(await ai.saveBlueprintDraft(uuidParam(params[0]), await body(request), owner().email)),
);
route('POST', 'admin/projects/:id/deep-dive/draft', 'owner', async ({ params }) =>
  json(await ai.draftDeepDive(uuidParam(params[0]))),
);
route('POST', 'admin/projects/:id/blueprint/analyze', 'owner', async ({ params, owner }) =>
  json(await ai.analyzeBlueprint(uuidParam(params[0]), owner().email)),
);
route('POST', 'admin/projects/:id/blueprint/:action', 'owner', async ({ params, owner }) =>
  json(await ai.blueprintAction(uuidParam(params[0]), params[1], owner().email)),
);
route('POST', 'admin/projects/:id/:action', 'owner', async ({ request, params, owner }) =>
  json(
    await projects.projectAction(
      uuidParam(params[0]),
      params[1],
      versionOf((await body(request)).version),
      owner().email,
    ),
  ),
);

// ---------------------------------------------------------------- studio: sections
route('GET', 'admin/sections/:kind', 'owner', async ({ url, params }) =>
  json(
    await sections.sectionDrafts(
      params[0],
      intParam(url, 'page', 0),
      url.searchParams.get('search') ?? '',
      url.searchParams.get('sort') ?? 'order',
    ),
  ),
);
route('POST', 'admin/sections/:kind', 'owner', async ({ request, params, owner }) =>
  json(await sections.createSection(params[0], await readJson(request), owner().email), 201),
);
route('PUT', 'admin/sections/:kind/:id', 'owner', async ({ request, params, owner }) => {
  const b = await body(request);
  return json(
    await sections.saveSection(
      params[0],
      uuidParam(params[1]),
      requireObject(b.item, 'item'),
      versionOf(b.version),
      owner().email,
    ),
  );
});
route('POST', 'admin/sections/:kind/:id/:action', 'owner', async ({ request, params, owner }) =>
  json(
    await sections.sectionAction(
      params[0],
      uuidParam(params[1]),
      versionOf((await body(request)).version),
      params[2],
      owner().email,
    ),
  ),
);

// ---------------------------------------------------------------- studio: media
route('GET', 'admin/media', 'owner', async ({ url }) =>
  json(await media.listMedia(intParam(url, 'page', 0))),
);
route('POST', 'admin/media', 'owner', async ({ request, owner }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400);
  }
  return json(await media.uploadMedia(form.get('file'), form.get('altText'), owner().email), 201);
});
route('GET', 'admin/media/:id', 'owner', async ({ params }) => media.mediaFile(uuidParam(params[0]), false));
route('PATCH', 'admin/media/:id', 'owner', async ({ request, params, owner }) => {
  const alt = (await body(request)).altText;
  if (typeof alt !== 'string' || !alt.trim()) throw new ApiError(400, '', { altText: 'must not be blank' });
  if (alt.length > 250) throw new ApiError(400, '', { altText: 'size must be between 0 and 250' });
  return json(await media.editAlt(uuidParam(params[0]), alt, owner().email));
});
route('DELETE', 'admin/media/:id', 'owner', async ({ params, owner }) => {
  await media.removeMedia(uuidParam(params[0]), owner().email);
  return noContent();
});
route('POST', 'admin/media/:id/restore', 'owner', async ({ params, owner }) =>
  json(await media.restoreMedia(uuidParam(params[0]), owner().email)),
);

// ---------------------------------------------------------------- studio: history, activity, covers
route('GET', 'admin/revisions/:kind/:identifier', 'owner', async ({ params }) =>
  json(await misc.revisionHistory(params[0], params[1])),
);
route('POST', 'admin/revisions/:kind/:identifier/restore', 'owner', async ({ request, params, owner }) =>
  json(await misc.restoreRevision(params[0], params[1], await body(request), owner().email)),
);
route('GET', 'admin/audit', 'owner', async ({ url }) =>
  json(await misc.auditEvents(intParam(url, 'page', 0))),
);
route('GET', 'admin/cover-generation', 'owner', async () => json({ enabled: ai.aiEnabled() }));
route('GET', 'admin/analytics', 'owner', async ({ url }) =>
  json(await insights.summary(intParam(url, 'days', 30))),
);
route('GET', 'admin/messages', 'owner', async ({ url }) =>
  json(await insights.messages(url.searchParams.get('box') ?? 'inbox', intParam(url, 'page', 0))),
);
route('GET', 'admin/messages/unread', 'owner', async () => json({ unread: await insights.unreadCount() }));
route('POST', 'admin/messages/:id/:action', 'owner', async ({ params }) => {
  await insights.messageAction(params[0], params[1]);
  return noContent();
});
route('POST', 'admin/cover-generation', 'owner', async ({ request }) =>
  ai.generateCover(await body(request)),
);

function match(method: string, segments: string[]) {
  let pathMatched = false;
  for (const r of routes) {
    if (r.pattern.length !== segments.length) continue;
    const params: string[] = [];
    if (
      !r.pattern.every((part, i) =>
        part.startsWith(':') ? (params.push(decodeURIComponent(segments[i])), true) : part === segments[i],
      )
    )
      continue;
    pathMatched = true;
    if (r.method === method) return { route: r, params };
  }
  return pathMatched ? 'method' : null;
}

export async function handle(request: Request, segments: string[]): Promise<Response> {
  try {
    await migrate();
    const found = match(request.method, segments);
    if (found === null) return json({}, 404);
    if (found === 'method') return json({}, 405);
    const { route: r, params } = found;
    const session = await loadSession(request);
    if (r.csrf) checkCsrf(request, session);
    if (r.access === 'owner') requireOwner(session);
    return await r.handler({
      request,
      url: new URL(request.url),
      params,
      session,
      owner: () => requireOwner(session),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

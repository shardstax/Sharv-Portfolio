/*
 * End-to-end API checks against a running server and a disposable database.
 *   API_BASE=http://localhost:3001 OWNER_EMAIL=… OWNER_PASSWORD=… DATABASE_URL=postgres://… npm test
 * Skipped when API_BASE is not set.
 */
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { deflateSync } from 'node:zlib';
import postgres from 'postgres';
import { PDFDocument } from 'pdf-lib';
import { STARTING_STORY } from '../src/components/lab/story.ts';

const BASE = process.env.API_BASE;
const skip = !BASE && 'set API_BASE to run API integration tests';

class Client {
  cookie = '';
  csrf = '';
  async req(method, path, { body, form, csrf = true, raw = false } = {}) {
    const headers = {};
    if (this.cookie) headers.cookie = this.cookie;
    if (csrf && method !== 'GET' && this.csrf) headers['X-CSRF-TOKEN'] = this.csrf;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const r = await fetch(BASE + '/api/v1' + path, { method, headers, body: payload });
    const set = r.headers.get('set-cookie');
    const m = set && /PORTFOLIO_SESSION=([^;]*)/.exec(set);
    if (m) this.cookie = m[1] ? 'PORTFOLIO_SESSION=' + m[1] : '';
    if (raw) return { status: r.status, headers: r.headers, bytes: Buffer.from(await r.arrayBuffer()) };
    const text = await r.text();
    return { status: r.status, json: text ? JSON.parse(text) : null };
  }
  async refresh() {
    this.csrf = (await this.req('GET', '/auth/csrf')).json.token;
  }
  async login(email = process.env.OWNER_EMAIL, password = process.env.OWNER_PASSWORD) {
    await this.refresh();
    const r = await this.req('POST', '/auth/login', { body: { email, password } });
    await this.refresh();
    return r;
  }
}

function png(width, height) {
  const table = [...Array(256)].map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b) => {
    let c = 0xffffffff;
    for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rows = [];
  for (let y = 0; y < height; y++) rows.push(Buffer.from([0]), Buffer.alloc(width * 3, 90));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const upload = (bytes, name, type, alt) => {
  const f = new FormData();
  f.set('file', new Blob([bytes], { type }), name);
  f.set('altText', alt);
  return f;
};

describe('API', { skip }, () => {
  const owner = new Client();
  const tag = 't' + Date.now().toString(36);
  before(async () => {
    assert.equal((await owner.login()).status, 200);
  });

  test('public endpoints answer, missing content is 404', async () => {
    const anon = new Client();
    assert.deepEqual((await anon.req('GET', '/health')).json, { status: 'ok' });
    for (const path of [
      '/public/profile',
      '/public/projects',
      '/public/sections',
      '/public/site-config',
      '/public/lab',
      '/public/skills',
      '/public/blueprints',
      '/public/ask',
    ]) {
      assert.equal((await anon.req('GET', path)).status, 200, path);
    }
    assert.equal((await anon.req('GET', '/public/projects/does-not-exist')).status, 404);
    assert.equal((await anon.req('GET', '/public/media/00000000-0000-4000-8000-000000000000')).status, 404);
    assert.equal((await anon.req('GET', '/nope')).status, 404);
  });

  test('authentication, CSRF and sessions', async () => {
    const anon = new Client();
    assert.equal((await anon.req('GET', '/admin/profile')).status, 401);
    assert.equal(
      (await anon.req('POST', '/auth/login', { body: { email: 'a@b.c', password: 'x' } })).status,
      403,
      'CSRF token required',
    );
    await anon.refresh();
    assert.equal(
      (await anon.req('POST', '/admin/projects', { body: {} })).status,
      401,
      'CSRF ok but not signed in',
    );
    const wrong = await anon.req('POST', '/auth/login', {
      body: { email: process.env.OWNER_EMAIL, password: 'wrong-password' },
    });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.json.message, 'Invalid credentials');
    const malformed = await anon.req('POST', '/auth/login', {
      body: { email: 'not-an-email', password: '' },
    });
    assert.equal(malformed.status, 400);
    assert.ok(malformed.json.fieldErrors.email && malformed.json.fieldErrors.password);
    const session = new Client();
    assert.equal((await session.login()).status, 200);
    assert.equal((await session.req('GET', '/auth/me')).json.email, process.env.OWNER_EMAIL);
    assert.equal(
      (await session.req('PUT', '/admin/profile', { body: {}, csrf: false })).status,
      403,
      'mutations need CSRF even when signed in',
    );
    assert.equal((await session.req('POST', '/auth/logout')).status, 204);
    assert.equal((await session.req('GET', '/auth/me')).status, 401);
  });

  test('project lifecycle: validate, version, publish, slug lock, delete, restore, history', async () => {
    const slug = `api-${tag}`;
    const project = {
      slug,
      title: 'API test',
      summary: 'Test.',
      tags: ['Java'],
      sourceUrl: null,
      art: 'stay',
      sections: [{ heading: 'One', body: 'Body.' }],
      featured: false,
      sortOrder: 9000,
      coverMediaId: null,
      coverAlt: null,
    };
    const invalid = await owner.req('POST', '/admin/projects', {
      body: { ...project, slug: 'Bad Slug', title: '', coverMediaId: '7d85e58e-e3d2-4013-acb7-be66c771920b' },
    });
    assert.equal(invalid.status, 400);
    assert.ok(
      ['slug', 'title', 'validCover'].every((k) => k in invalid.json.fieldErrors),
      JSON.stringify(invalid.json),
    );
    const created = await owner.req('POST', '/admin/projects', { body: project });
    assert.equal(created.status, 201);
    const id = created.json.id;
    assert.equal(
      (await owner.req('PUT', `/admin/projects/${id}`, { body: { project, version: 5 } })).status,
      409,
    );
    const invalidSave = await owner.req('PUT', `/admin/projects/${id}`, {
      body: { project: { ...project, sections: [{ heading: '', body: 'x' }] }, version: 1 },
    });
    assert.ok('project.sections[0].heading' in invalidSave.json.fieldErrors);
    assert.equal(
      (
        await owner.req('PUT', `/admin/projects/${id}`, {
          body: { project: { ...project, summary: 'Edited.' }, version: 1 },
        })
      ).json.version,
      2,
    );
    assert.equal(
      (await new Client().req('GET', `/public/projects/${slug}`)).status,
      404,
      'drafts stay private',
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/publish`, { body: { version: 1 } })).status,
      409,
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/publish`, { body: { version: 2 } })).json.published,
      true,
    );
    assert.equal((await new Client().req('GET', `/public/projects/${slug}`)).json.summary, 'Edited.');
    assert.equal(
      (
        await owner.req('PUT', `/admin/projects/${id}`, {
          body: { project: { ...project, slug: slug + '-x' }, version: 2 },
        })
      ).status,
      409,
      'published slug is locked',
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/unpublish`, { body: { version: 2 } })).json.published,
      false,
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/delete`, { body: { version: 2 } })).json.deleted,
      true,
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/delete`, { body: { version: 2 } })).status,
      409,
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/restore`, { body: { version: 2 } })).json.deleted,
      false,
    );
    assert.equal(
      (await owner.req('POST', `/admin/projects/${id}/explode`, { body: { version: 2 } })).status,
      404,
    );
    const history = (await owner.req('GET', `/admin/revisions/projects/${id}`)).json;
    assert.deepEqual(
      history.map((r) => r.version),
      [2, 1],
    );
    const restored = await owner.req('POST', `/admin/revisions/projects/${id}/restore`, {
      body: { revisionId: history[1].id, version: 2 },
    });
    assert.equal(restored.json.version, 3);
    assert.equal((await owner.req('GET', `/admin/projects/${id}`)).json.project.summary, 'Test.');
  });

  test('skills: optional description and unpublished-changes flag', async () => {
    const find = async (kind, id) =>
      (await owner.req('GET', `/admin/sections/${kind}?page=0&sort=order`)).json.find((d) => d.id === id);
    const cat = await owner.req('POST', '/admin/sections/skills', {
      body: { name: `Opt ${tag}`, description: '', icon: '*', sortOrder: 9100 },
    });
    assert.equal(cat.status, 201, 'a category needs no description');
    assert.equal((await find('skills', cat.json.id)).unpublished, true, 'a new item is not live yet');
    const published = await owner.req('POST', `/admin/sections/skills/${cat.json.id}/publish`, {
      body: { version: 1 },
    });
    assert.equal(published.status, 200);
    assert.equal(
      (await find('skills', cat.json.id)).unpublished,
      false,
      'nothing pending right after publishing',
    );
    const renamed = await owner.req('PUT', `/admin/sections/skills/${cat.json.id}`, {
      body: { item: { ...cat.json.item, name: `Renamed ${tag}` }, version: 1 },
    });
    assert.equal(renamed.status, 200);
    assert.equal(
      (await find('skills', cat.json.id)).unpublished,
      true,
      'an edit after publishing is pending',
    );
    const live = (await new Client().req('GET', '/public/sections')).json.skills.find(
      (c) => c.name === `Opt ${tag}`,
    );
    assert.ok(live, 'the published name stays live until the edit is published');
    assert.equal(live.description, '');
  });

  test('sections: validation, publish rules, article slug lock', async () => {
    const invalid = await owner.req('POST', '/admin/sections/experience', {
      body: {
        title: '',
        organization: 'O',
        location: 'L',
        period: 'P',
        summary: 'S',
        achievements: [''],
        sortOrder: -1,
      },
    });
    assert.equal(invalid.status, 400);
    assert.ok(['title', 'sortOrder'].every((k) => k in invalid.json.fieldErrors));
    const exp = await owner.req('POST', '/admin/sections/experience', {
      body: {
        title: `Role ${tag}`,
        organization: 'O',
        location: 'L',
        period: '2020',
        summary: 'S',
        achievements: ['Did it'],
        sortOrder: 9000,
      },
    });
    assert.equal(exp.status, 201);
    assert.equal(
      (await owner.req('POST', `/admin/sections/experience/${exp.json.id}/publish`, { body: { version: 1 } }))
        .json.published,
      true,
    );
    const cat = await owner.req('POST', '/admin/sections/skills', {
      body: { name: `Cat ${tag}`, description: 'D', icon: '*', sortOrder: 9000 },
    });
    const skill = await owner.req('POST', '/admin/sections/skill', {
      body: { name: `Skill ${tag}`, categoryId: cat.json.id, sortOrder: 0 },
    });
    assert.equal(
      (await owner.req('POST', `/admin/sections/skill/${skill.json.id}/publish`, { body: { version: 1 } }))
        .status,
      400,
      'category must be published first',
    );
    await owner.req('POST', `/admin/sections/skills/${cat.json.id}/publish`, { body: { version: 1 } });
    assert.equal(
      (await owner.req('POST', `/admin/sections/skill/${skill.json.id}/publish`, { body: { version: 1 } }))
        .status,
      200,
    );
    const article = await owner.req('POST', '/admin/sections/articles', {
      body: {
        slug: `note-${tag}`,
        title: 'T',
        excerpt: 'E',
        bodyMarkdown: '# Hi',
        category: 'C',
        tags: ['a'],
        sortOrder: 0,
      },
    });
    await owner.req('POST', `/admin/sections/articles/${article.json.id}/publish`, { body: { version: 1 } });
    assert.equal(
      (
        await owner.req('PUT', `/admin/sections/articles/${article.json.id}`, {
          body: { item: { ...article.json.item, slug: `note-${tag}-x` }, version: 1 },
        })
      ).status,
      409,
    );
    assert.equal((await owner.req('GET', '/admin/sections/nope')).status, 404);
  });

  test('media: type sniffing, alt text, privacy, reference protection', async () => {
    assert.equal(
      (
        await owner.req('POST', '/admin/media', {
          form: upload(Buffer.from('not an image'), 'fake.png', 'image/png', 'Fake'),
        })
      ).status,
      415,
    );
    assert.equal(
      (await owner.req('POST', '/admin/media', { form: upload(png(4, 3), 'a.png', 'image/png', '') })).status,
      400,
    );
    const image = await owner.req('POST', '/admin/media', {
      form: upload(png(4, 3), `pic-${tag}.png`, 'image/png', 'A test image'),
    });
    assert.equal(image.status, 201);
    assert.equal(image.json.mimeType, 'image/png');
    assert.deepEqual([image.json.width, image.json.height], [4, 3]);
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    const pdf = await owner.req('POST', '/admin/media', {
      form: upload(Buffer.from(await doc.save()), `doc-${tag}.pdf`, 'application/pdf', 'Resume'),
    });
    assert.equal(pdf.json.mimeType, 'application/pdf');
    assert.equal(
      (await owner.req('PATCH', `/admin/media/${image.json.id}`, { body: { altText: '' } })).json.fieldErrors
        .altText,
      'must not be blank',
    );
    assert.equal(
      (await owner.req('PATCH', `/admin/media/${image.json.id}`, { body: { altText: 'Renamed' } })).json
        .altText,
      'Renamed',
    );
    assert.equal(
      (await new Client().req('GET', `/public/media/${image.json.id}`)).status,
      404,
      'unpublished media is private',
    );
    const file = await owner.req('GET', `/admin/media/${image.json.id}`, { raw: true });
    assert.equal(file.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(file.bytes, png(4, 3));
    const project = {
      slug: `media-${tag}`,
      title: 'Media',
      summary: 'S',
      tags: [],
      art: 'geo',
      sections: [],
      coverMediaId: image.json.id,
      coverAlt: 'Cover',
    };
    const p = await owner.req('POST', '/admin/projects', { body: project });
    await owner.req('POST', `/admin/projects/${p.json.id}/publish`, { body: { version: 1 } });
    assert.equal(
      (await new Client().req('GET', `/public/media/${image.json.id}`, { raw: true })).status,
      200,
      'published media is public',
    );
    assert.equal(
      (await owner.req('DELETE', `/admin/media/${image.json.id}`)).status,
      409,
      'referenced media cannot be removed',
    );
    assert.equal((await owner.req('DELETE', `/admin/media/${pdf.json.id}`)).status, 204);
    assert.equal((await owner.req('DELETE', `/admin/media/${pdf.json.id}`)).status, 404);
    assert.equal((await owner.req('POST', `/admin/media/${pdf.json.id}/restore`)).json.deleted, false);
  });

  test('profile and settings validation', async () => {
    const profile = await owner.req('PUT', '/admin/profile', {
      body: { profile: { name: '', email: 'bad', github: 'http://x' }, version: 1 },
    });
    assert.equal(profile.status, 400);
    assert.ok(
      ['profile.name', 'profile.email', 'profile.github'].every((k) => k in profile.json.fieldErrors),
      JSON.stringify(profile.json),
    );
    const site = await owner.req('PUT', '/admin/site-config', {
      body: {
        config: {
          siteTitle: 'T',
          siteDescription: '',
          canonicalOrigin: 'http://x',
          theme: { preset: 'noir-signal', accent: 'red', heroMotifEnabled: true },
          sections: [],
          featuredProjectsLimit: 99,
        },
        version: 1,
      },
    });
    assert.equal(site.status, 400);
    assert.ok(
      [
        'config.siteDescription',
        'config.canonicalOrigin',
        'config.theme.accent',
        'config.featuredProjectsLimit',
        'config.validSections',
      ].every((k) => k in site.json.fieldErrors),
      JSON.stringify(site.json),
    );
    assert.ok((await owner.req('GET', '/admin/audit')).json.length > 0);
  });

  test('Lab settings: validate, save, publish story and media, and restore history', async () => {
    const anon = new Client();
    assert.equal((await anon.req('GET', '/admin/lab')).status, 401);
    await anon.refresh();
    assert.equal((await anon.req('POST', '/admin/lab/depth-map', { body: {} })).status, 401);

    const original = await owner.req('GET', '/admin/lab');
    const currentPublic = await anon.req('GET', '/public/lab');
    const history = await owner.req('GET', '/admin/revisions/lab/singleton');
    assert.equal(original.status, 200);
    assert.equal(currentPublic.status, 200);
    assert.equal(history.status, 200);
    const originalRevision = history.json.find((revision) => revision.published);
    assert.ok(originalRevision);
    const { lab, version } = original.json;
    const sectionKeys = ['boot', 'hero', 'experience', 'skills', 'work', 'contact', 'portrait'];
    assert.deepEqual(
      lab.sections.map(({ key }) => key),
      sectionKeys,
    );
    assert.deepEqual(
      currentPublic.json.sections.map(({ key }) => key),
      sectionKeys,
    );

    const invalid = await owner.req('PUT', '/admin/lab', {
      body: {
        version,
        lab: {
          ...lab,
          accent: 'purple',
          sections: lab.sections.map((section) => {
            if (section.key === 'boot') return { ...section, key: 'hero', enabled: false };
            return section.key === 'hero' ? { ...section, enabled: false } : section;
          }),
          copy: { ...lab.copy, principle: 'Build thoughtfully.', principleHighlight: 'Missing phrase' },
          projects: ['same-project', 'same-project'],
        },
      },
    });
    assert.equal(invalid.status, 400);
    assert.ok(
      ['lab.accent', 'lab.validSections', 'lab.copy.principleHighlight', 'lab.projects'].every(
        (key) => key in invalid.json.fieldErrors,
      ),
      JSON.stringify(invalid.json),
    );

    const [name, puzzle] = STARTING_STORY;
    const contact = STARTING_STORY.at(-1);
    const invalidStories = [
      ['story', [name, contact]],
      [
        'story',
        [name, ...Array.from({ length: 15 }, (_, index) => ({ ...puzzle, id: `puzzle-${index}` })), contact],
      ],
      ['story[0].scene', [puzzle, name, contact]],
      ['story[1].scene', [name, { ...name, id: puzzle.id }, contact]],
      ['story[1].id', [name, { ...puzzle, id: name.id }, contact]],
      ['story[1].id', [name, { ...puzzle, id: 'Invalid ID' }, contact]],
      ['story', [name, puzzle, { ...contact, scene: 'lights' }]],
      ['story[1].title', [name, { ...puzzle, title: '' }, contact]],
      ['story[1].title', [name, { ...puzzle, title: 'a'.repeat(91) }, contact]],
      ['story[1].line', [name, { ...puzzle, line: 'a'.repeat(161) }, contact]],
      ['story[1].line', [name, { ...puzzle, line: '{employer}' }, contact]],
      [
        'story[1].link.label',
        [name, { ...puzzle, link: { type: 'skills', label: 'a'.repeat(61) } }, contact],
      ],
      [
        'story[1].link.url',
        [name, { ...puzzle, link: { type: 'url', label: 'Open', url: 'http://example.com/' } }, contact],
      ],
    ];
    for (const [field, story] of invalidStories) {
      const result = await owner.req('PUT', '/admin/lab', { body: { version, lab: { ...lab, story } } });
      assert.equal(result.status, 400, field);
      assert.ok(result.json.fieldErrors['lab.' + field], JSON.stringify(result.json));
    }

    const missingImage = await owner.req('PUT', '/admin/lab', {
      body: {
        version,
        lab: { ...lab, portrait: { ...lab.portrait, depthMediaId: '00000000-0000-4000-8000-000000000000' } },
      },
    });
    assert.equal(missingImage.status, 400);
    assert.ok(missingImage.json.fieldErrors['lab.portrait.depthMediaId']);

    const image = await owner.req('POST', '/admin/media', {
      form: upload(png(4, 3), `lab-${tag}.png`, 'image/png', 'Lab test image'),
    });
    assert.equal(image.status, 201);
    const imageFeatures = await owner.req('GET', '/admin/cover-generation');
    assert.equal(imageFeatures.status, 200);
    if (!imageFeatures.json.enabled) {
      assert.equal(
        (await owner.req('POST', '/admin/lab/depth-map', { body: { mediaId: image.json.id } })).status,
        503,
      );
    }
    const mediaPath = '/public/media/' + image.json.id;
    const changed = {
      ...lab,
      mainSiteLink: !currentPublic.json.mainSiteLink,
      soundDefault: !lab.soundDefault,
      portrait: { ...lab.portrait, frontMediaId: image.json.id },
      sections: lab.sections.map((section) =>
        section.key === 'boot' || section.key === 'skills'
          ? { ...section, enabled: section.key === 'boot' }
          : section,
      ),
      story: STARTING_STORY,
    };
    const legacy = {
      ...changed,
      sections: [
        ...changed.sections
          .filter(({ key }) => key !== 'boot')
          .reverse()
          .map((section, index) => ({ ...section, order: index * 10 })),
        { key: 'beyond', enabled: true, order: 70 },
      ],
      copy: { ...changed.copy, beyondTitle: 'Old gallery' },
      beyond: [{ mediaId: '00000000-0000-4000-8000-000000000000', caption: 'Old image' }],
    };
    delete legacy.story;
    const saved = await owner.req('PUT', '/admin/lab', { body: { version, lab: legacy } });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    let latestVersion = saved.json.version;
    try {
      assert.deepEqual(saved.json, { lab: changed, version: version + 1, published: false });
      assert.deepEqual((await anon.req('GET', '/public/lab')).json, currentPublic.json);
      assert.equal((await anon.req('GET', mediaPath)).status, 404);

      const customStory = [
        { ...name, line: 'Meet {name}.' },
        {
          ...puzzle,
          title: '{projects} projects',
          line: 'Built while working as {role} at {company}.',
          link: { type: 'url', label: 'More from {name}', url: 'https://example.com/work' },
        },
        contact,
      ];
      const edited = { ...changed, story: customStory };
      const storySaved = await owner.req('PUT', '/admin/lab', {
        body: { version: latestVersion, lab: edited },
      });
      assert.equal(storySaved.status, 200, JSON.stringify(storySaved.json));
      latestVersion = storySaved.json.version;
      assert.deepEqual(storySaved.json.lab.story, customStory);
      assert.deepEqual((await owner.req('GET', '/admin/lab')).json.lab.story, customStory);
      assert.deepEqual((await anon.req('GET', '/public/lab')).json, currentPublic.json);

      const stale = await owner.req('POST', '/admin/lab/publish', { body: { version } });
      assert.equal(stale.status, 409);
      const published = await owner.req('POST', '/admin/lab/publish', { body: { version: latestVersion } });
      assert.equal(published.status, 200);
      assert.equal(published.json.published, true);
      assert.deepEqual((await anon.req('GET', '/public/lab')).json, edited);
      assert.equal((await anon.req('GET', mediaPath, { raw: true })).status, 200);
      assert.equal((await owner.req('DELETE', '/admin/media/' + image.json.id)).status, 409);
    } finally {
      const restored = await owner.req('POST', '/admin/revisions/lab/singleton/restore', {
        body: { revisionId: originalRevision.id, version: latestVersion },
      });
      assert.equal(restored.status, 200, JSON.stringify(restored.json));
      latestVersion = restored.json.version;
      assert.equal(
        (await owner.req('POST', '/admin/lab/publish', { body: { version: latestVersion } })).status,
        200,
      );
      if (!original.json.published) {
        assert.equal(
          (await owner.req('PUT', '/admin/lab', { body: { version: latestVersion, lab } })).status,
          200,
        );
      }
    }
    assert.deepEqual((await anon.req('GET', '/public/lab')).json, currentPublic.json);
    const restoredDraft = await owner.req('GET', '/admin/lab');
    assert.deepEqual(restoredDraft.json.lab, lab);
    assert.equal(restoredDraft.json.published, original.json.published);
    assert.equal((await anon.req('GET', mediaPath)).status, 404);
  });

  test(
    'blueprints stay private until published',
    { skip: !process.env.DATABASE_URL && 'needs DATABASE_URL' },
    async () => {
      const project = {
        slug: `bp-${tag}`,
        title: 'BP',
        summary: 'S',
        tags: ['Java'],
        sourceUrl: 'https://github.com/example/fixture',
        art: 'stay',
        sections: [],
      };
      const created = await owner.req('POST', '/admin/projects', { body: project });
      const id = created.json.id;
      await owner.req('POST', `/admin/projects/${id}/publish`, { body: { version: 1 } });
      const base = `/admin/projects/${id}/blueprint`;
      const view = await owner.req('GET', base);
      assert.equal(view.json.repository, 'https://github.com/example/fixture');
      assert.equal(view.json.draft, null);
      const blueprint = {
        headline: 'AI headline',
        nodes: [
          { id: 'api', label: 'API', kind: 'service', detail: 'd', path: '' },
          { id: 'db', label: 'DB', kind: 'database', detail: 'd', path: '' },
        ],
        edges: [{ from: 'api', to: 'db', label: 'queries' }],
        flow: {
          name: 'Reading',
          steps: [
            { label: 'GET', node: 'api', detail: '', weight: 2, path: '' },
            { label: 'select', node: 'db', detail: '', weight: 4, path: '' },
          ],
        },
        decisions: [],
        metrics: [],
        stack: ['Java'],
      };
      assert.equal(
        (await owner.req('PUT', base, { body: { blueprint } })).status,
        409,
        'nothing to edit before analysis',
      );
      const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
      await sql`INSERT INTO project_blueprint(entry_id, draft, draft_commit, draft_model, draft_generated_at) VALUES (${id}, ${sql.json(blueprint)}, ${'a'.repeat(40)}, 'test', now())`;
      await sql.end();
      assert.equal(
        (await owner.req('PUT', base, { body: { blueprint: { ...blueprint, nodes: [] } } })).status,
        400,
      );
      assert.equal(
        (await owner.req('PUT', base, { body: { blueprint: { ...blueprint, headline: 'Edited' } } })).json
          .draft.headline,
        'Edited',
      );
      const publicSlugs = async () =>
        (await new Client().req('GET', '/public/blueprints')).json.map((b) => b.slug);
      assert.ok(!(await publicSlugs()).includes(project.slug));
      assert.equal((await owner.req('POST', base + '/publish')).json.publishedCommit, 'a'.repeat(40));
      const published = (await new Client().req('GET', '/public/blueprints')).json.find(
        (b) => b.slug === project.slug,
      );
      assert.equal(published.blueprint.headline, 'Edited');
      assert.equal((await owner.req('POST', base + '/unpublish')).status, 200);
      assert.ok(!(await publicSlugs()).includes(project.slug));
    },
  );
});

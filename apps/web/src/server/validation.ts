import { z } from 'zod';
import { STARTING_STORY, STORY_SCENES, STORY_TOKENS } from '@/components/lab/story';
import { ApiError } from './http';
import { isGitHubUsername } from './github-pulse-core';

/*
 * Content schemas and their validation rules. Field paths look like "project.sections[0].heading",
 * which the studio uses to highlight inputs. Optional fields normalize to null and optional lists to [].
 */

const blank = (v: string) => v.trim().length === 0;

type TextRule = {
  max: number;
  min?: number;
  required?: boolean;
  pattern?: RegExp;
  https?: boolean;
  email?: boolean;
};

function text({ max, min = 0, required = false, pattern, https, email }: TextRule) {
  const base = z
    .preprocess((v) => (v === undefined ? null : v), z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .transform((v) => (v === null ? null : String(v)));
  return base.superRefine((value, ctx) => {
    if (value === null || (required && blank(value))) {
      if (required) ctx.addIssue({ code: 'custom', message: 'must not be blank' });
      return;
    }
    if (value.length > max || value.length < min)
      ctx.addIssue({ code: 'custom', message: `size must be between ${min} and ${max}` });
    if (pattern && !pattern.test(value))
      ctx.addIssue({ code: 'custom', message: `must match "${pattern.source.replace(/^\^|\$$/g, '')}"` });
    if (https && value.length && !isHttpsUrl(value))
      ctx.addIssue({ code: 'custom', message: 'must be a valid URL' });
    if (email && value.length && !/^[^\s@]+@[^\s@]+$/.test(value))
      ctx.addIssue({ code: 'custom', message: 'must be a well-formed email address' });
  });
}
const requiredText = (max: number, extra: Omit<TextRule, 'max' | 'required'> = {}) =>
  text({ max, required: true, ...extra }).transform((v) => v as string);

function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname;
  } catch {
    return false;
  }
}

const int = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === undefined || v === null ? 0 : typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : v),
    z
      .number({ message: 'must be a number' })
      .int('must be a whole number')
      .min(min, `must be greater than or equal to ${min}`)
      .max(max, `must be less than or equal to ${max}`),
  );
const anyInt = z.preprocess((v) => (v === undefined || v === null ? 0 : v), z.number().int());
const bool = z.preprocess(
  (v) => (v === undefined || v === null ? false : v),
  z.boolean({ message: 'must be a boolean' }),
);
const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'must be a valid UUID')
  .transform((v) => v.toLowerCase());
const optionalUuid = z.preprocess((v) => (v === undefined || v === '' ? null : v), uuid.nullable());
const requiredUuid = z
  .preprocess((v) => (v === undefined ? null : v), uuid.nullable())
  .superRefine((v, ctx) => {
    if (v === null) ctx.addIssue({ code: 'custom', message: 'must not be null' });
  })
  .transform((v) => v as string);

function list<T extends z.ZodTypeAny>(item: T, max: number, { required = false, min = 0 } = {}) {
  return z
    .preprocess((v) => (v === undefined ? null : v), z.array(item).nullable())
    .superRefine((v, ctx) => {
      if (v === null) {
        if (required) ctx.addIssue({ code: 'custom', message: 'must not be null' });
        return;
      }
      if (v.length > max || v.length < min)
        ctx.addIssue({ code: 'custom', message: `size must be between ${min} and ${max}` });
    })
    .transform((v) => (v ?? []) as z.infer<T>[]);
}

// ---------------------------------------------------------------- content records

const socialLink = z.object({ label: requiredText(40), url: requiredText(500, { https: true }) });

export const profileSchema = z
  .object({
    name: requiredText(100),
    role: requiredText(100),
    location: text({ max: 100 }),
    tagline: requiredText(180),
    intro: requiredText(500),
    about: requiredText(3000),
    email: requiredText(254, { email: true }),
    github: text({ max: 500, https: true }),
    linkedin: text({ max: 500, https: true }),
    resumeMediaId: optionalUuid,
    portraitMediaId: optionalUuid,
    portraitAlt: text({ max: 250 }),
    socialLinks: list(socialLink, 10),
  })
  .superRefine((p, ctx) => {
    if (p.portraitMediaId && (!p.portraitAlt || blank(p.portraitAlt)))
      ctx.addIssue({ code: 'custom', path: ['validPortrait'], message: 'Portrait requires alt text' });
  });

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const section = z.object({ heading: requiredText(120), body: requiredText(5000) });
const galleryImage = z.object({ id: requiredUuid, alt: requiredText(250) });

// Architecture deep-dive on a case study: problem → constraints → design → trade-offs → results.
const tradeoff = z.object({ decision: requiredText(160), why: requiredText(600), cost: text({ max: 400 }) });
const deepDive = z
  .object({
    problem: text({ max: 1500 }),
    constraints: list(requiredText(200), 8),
    design: text({ max: 3000 }),
    tradeoffs: list(tradeoff, 8),
    results: list(requiredText(200), 8),
  })
  .transform((d) =>
    d.problem?.trim() || d.constraints.length || d.design?.trim() || d.tradeoffs.length || d.results.length
      ? d
      : null,
  );

export const projectSchema = z
  .object({
    slug: requiredText(100, { pattern: SLUG }),
    title: requiredText(120),
    summary: requiredText(500),
    tags: list(requiredText(40), 20, { required: true }),
    sourceUrl: text({ max: 500, https: true }),
    liveUrl: text({ max: 500, https: true }),
    highlights: list(requiredText(110), 3),
    art: text({ max: 10, pattern: /^(stay|geo)$/ }),
    sections: list(section, 20, { required: true }),
    featured: bool,
    sortOrder: int(0, 10000),
    coverMediaId: optionalUuid,
    coverAlt: text({ max: 250 }),
    skillIds: list(requiredUuid, 50),
    gallery: list(galleryImage, 12),
    deepDive: z
      .preprocess((v) => (v === undefined ? null : v), deepDive.nullable())
      .transform((d) => d ?? null),
  })
  .superRefine((p, ctx) => {
    if (p.art === null) ctx.addIssue({ code: 'custom', path: ['art'], message: 'must not be null' });
    if (p.coverMediaId && (!p.coverAlt || blank(p.coverAlt)))
      ctx.addIssue({ code: 'custom', path: ['validCover'], message: 'Cover image requires alt text' });
    if (new Set(p.skillIds).size !== p.skillIds.length)
      ctx.addIssue({ code: 'custom', path: ['uniqueSkills'], message: 'Skill relationships must be unique' });
    if (new Set(p.gallery.map((g) => g.id)).size !== p.gallery.length)
      ctx.addIssue({ code: 'custom', path: ['uniqueGallery'], message: 'Gallery images must be unique' });
  });

export const experienceSchema = z
  .object({
    title: requiredText(120),
    organization: requiredText(120),
    location: requiredText(120),
    period: requiredText(80),
    summary: requiredText(500),
    achievements: list(requiredText(600), 20),
    details: text({ max: 4000 }),
    sortOrder: int(0, 10000),
    skillIds: list(requiredUuid, 50),
  })
  .superRefine((e, ctx) => {
    if (new Set(e.skillIds).size !== e.skillIds.length)
      ctx.addIssue({ code: 'custom', path: ['uniqueSkills'], message: 'Experience skills must be unique' });
  });
export const skillCategorySchema = z.object({
  name: requiredText(100),
  description: text({ max: 300 }),
  icon: requiredText(8),
  sortOrder: int(0, 10000),
});
export const skillSchema = z.object({
  name: requiredText(40),
  categoryId: requiredUuid,
  sortOrder: int(0, 10000),
});
export const educationSchema = z.object({
  institution: requiredText(160),
  credential: requiredText(200),
  location: requiredText(120),
  period: requiredText(80),
  sortOrder: int(0, 10000),
});
const mediaReference = z.object({ id: requiredUuid, alt: requiredText(250) });
export const articleSchema = z
  .object({
    slug: requiredText(100, { pattern: SLUG }),
    title: requiredText(160),
    excerpt: requiredText(500),
    bodyMarkdown: requiredText(100000),
    category: requiredText(100),
    tags: list(requiredText(40), 20, { required: true }),
    sortOrder: int(0, 10000),
    coverMediaId: optionalUuid,
    coverAlt: text({ max: 250 }),
    attachments: list(mediaReference, 12),
  })
  .superRefine((a, ctx) => {
    const ok =
      (!a.coverMediaId || (a.coverAlt && !blank(a.coverAlt))) &&
      new Set(a.attachments.map((x) => x.id)).size === a.attachments.length;
    if (!ok)
      ctx.addIssue({
        code: 'custom',
        path: ['validMedia'],
        message: 'Article media requires descriptions and unique files',
      });
  });

const hexColor = /^#[0-9A-Fa-f]{6}$/;
const SECTION_KEYS = [
  'hero',
  'work',
  'experience',
  'constellation',
  'skills',
  'about',
  'journal',
  'contact',
] as const;
export const siteConfigSchema = z
  .object({
    siteTitle: requiredText(120),
    siteDescription: requiredText(300),
    canonicalOrigin: text({ max: 255, pattern: /^https:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?\/?$/ }),
    theme: z.object({
      preset: requiredText(20, { pattern: /^noir-signal$/ }),
      accent: requiredText(7, { pattern: hexColor }),
      heroMotifEnabled: bool,
    }),
    sections: list(
      z.object({
        key: z.enum(SECTION_KEYS, { message: `must match "${SECTION_KEYS.join('|')}"` }),
        order: anyInt,
        enabled: bool,
        showInNav: bool,
        label: requiredText(40),
      }),
      8,
      { required: true, min: 8 },
    ),
    featuredProjectsLimit: int(0, 12),
    bookingUrl: text({ max: 500, https: true }),
    contactForm: z.preprocess(
      (v) => (v === undefined || v === null ? true : v),
      z.boolean({ message: 'must be a boolean' }),
    ),
    githubPulse: z
      .object({
        lab: z.boolean().default(true),
        site: z.boolean().default(true),
        username: z
          .string()
          .trim()
          .refine((value) => !value || isGitHubUsername(value), 'Enter a GitHub username.')
          .default(''),
      })
      .prefault({}),
    projectLineup: list(z.object({ slug: requiredText(100, { pattern: SLUG }), featured: bool }), 200),
    copy: z.preprocess(
      (v) => (v === undefined || v === null ? {} : v),
      z.object({
        workTitle: text({ max: 120 }),
        experienceTitle: text({ max: 120 }),
        skillsTitle: text({ max: 120 }),
        aboutTitle: text({ max: 120 }),
        journalTitle: text({ max: 120 }),
        contactTitle: text({ max: 300 }),
        contactText: text({ max: 300 }),
        projectsTitle: text({ max: 120 }),
        projectsIntro: text({ max: 300 }),
      }),
    ),
  })
  .superRefine((c, ctx) => {
    if (c.canonicalOrigin && !validOrigin(c.canonicalOrigin))
      ctx.addIssue({
        code: 'custom',
        path: ['validOrigin'],
        message: 'Canonical origin must be a valid HTTPS origin',
      });
    const keys = c.sections.map((s) => s.key);
    const ok =
      new Set(keys).size === keys.length &&
      c.sections.some((s) => s.key === 'hero' && s.enabled) &&
      c.sections.some((s) => s.key === 'contact' && s.enabled);
    if (!ok)
      ctx.addIssue({
        code: 'custom',
        path: ['validSections'],
        message: 'Section keys must be unique and hero and contact must remain enabled',
      });
    if (new Set(c.projectLineup.map((p) => p.slug)).size !== c.projectLineup.length)
      ctx.addIssue({
        code: 'custom',
        path: ['validLineup'],
        message: 'Each project can appear in the lineup only once',
      });
  });
function validOrigin(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !!url.hostname &&
      !url.username &&
      !url.password &&
      (url.pathname === '/' || url.pathname === '') &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

const LAB_SECTION_KEYS = ['boot', 'hero', 'experience', 'skills', 'work', 'contact', 'portrait'] as const;
const labText = (max: number) => z.string().max(max).default('');

const storyPlaceholders = new Set(STORY_TOKENS.map((token) => `{${token}}`));
const storyText = (max: number) =>
  z
    .string()
    .max(max)
    .refine(
      (value) => [...value.matchAll(/\{[^{}]+\}/g)].every(([token]) => storyPlaceholders.has(token)),
      'Use only {name}, {projects}, {role}, and {company} as tokens',
    );
const storyLinkLabel = storyText(60).refine((value) => !blank(value), 'Enter a link label');
const storyChapter = z
  .object({
    id: z.string().regex(SLUG, 'Use a lowercase slug'),
    scene: z.enum(STORY_SCENES.map(({ key }) => key)),
    title: storyText(90),
    line: storyText(160),
    link: z.discriminatedUnion('type', [
      z.object({ type: z.literal('none') }),
      z.object({ type: z.literal('role') }),
      z.object({ type: z.enum(['skills', 'projects', 'contact']), label: storyLinkLabel }),
      z.object({
        type: z.literal('url'),
        label: storyLinkLabel,
        url: z
          .string()
          .trim()
          .refine((value) => /^https:\/\//i.test(value) && isHttpsUrl(value), 'Enter a valid HTTPS URL'),
      }),
    ]),
  })
  .superRefine(({ scene, title }, ctx) => {
    if (scene !== 'name' && blank(title))
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'Enter a chapter title' });
  });

const labStory = z
  .array(storyChapter)
  .min(3, 'Add at least 3 chapters')
  .max(16, 'Use at most 16 chapters')
  .superRefine((story, ctx) => {
    const ids = new Set<string>();
    for (const [index, chapter] of story.entries()) {
      if (ids.has(chapter.id))
        ctx.addIssue({ code: 'custom', path: [index, 'id'], message: 'Chapter IDs must be unique' });
      ids.add(chapter.id);
      if (index === 0 && chapter.scene !== 'name')
        ctx.addIssue({ code: 'custom', path: [index, 'scene'], message: 'Start with the Name scene' });
      if (index !== 0 && chapter.scene === 'name')
        ctx.addIssue({
          code: 'custom',
          path: [index, 'scene'],
          message: 'Use the Name scene only at the start',
        });
    }
    if (!story.some(({ scene }) => scene === 'contact'))
      ctx.addIssue({ code: 'custom', message: 'Include at least one Contact scene' });
  })
  .prefault(STARTING_STORY);

export const labSchema = z
  .object({
    enabled: z.boolean().default(true),
    mainSiteLink: z.boolean().default(true),
    sections: z.array(z.object({ key: z.string(), enabled: z.boolean() })).default([]),
    bootMode: z.enum(['first-visit', 'every-visit', 'off']).default('every-visit'),
    soundDefault: z.boolean().default(false),
    /** An uploaded MP3 or M4A that plays once a visitor enters with sound. */
    musicMediaId: optionalUuid.default(null),
    musicVolume: z.number().min(0).max(1).default(0.55),
    accent: z.string().regex(hexColor, 'Use a hex color such as #8b5cf6').default('#8b5cf6'),
    accentSecondary: z.string().regex(hexColor, 'Use a hex color such as #22d3ee').default('#22d3ee'),
    copy: z
      .object({
        heroKicker: labText(80),
        heroTagline: labText(160),
        scrollHint: labText(60),
        principle: labText(240),
        principleHighlight: labText(80),
        drives: labText(600),
        experienceTitle: labText(80),
        skillsTitle: labText(80),
        workTitle: labText(80),
        contactTitle: labText(120),
        contactText: labText(300),
        footerLine: labText(120),
      })
      .prefault({}),
    portrait: z
      .object({
        frontMediaId: optionalUuid,
        angleMediaId: optionalUuid,
        depthMediaId: optionalUuid,
        alt: labText(200),
      })
      .prefault({ frontMediaId: null, angleMediaId: null, depthMediaId: null }),
    projects: z.array(z.string().max(100).regex(SLUG, 'Use a valid project slug')).max(24).default([]),
    story: labStory,
  })
  .superRefine((lab, ctx) => {
    if (
      LAB_SECTION_KEYS.some((key) => lab.sections.filter((section) => section.key === key).length > 1) ||
      lab.sections.some(({ key, enabled }) => (key === 'hero' || key === 'contact') && !enabled)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['validSections'],
        message: 'Section keys must be unique and hero and contact must remain enabled',
      });
    }
    if (new Set(lab.projects).size !== lab.projects.length)
      ctx.addIssue({
        code: 'custom',
        path: ['projects'],
        message: 'Each project can appear in the Lab only once',
      });
    if (lab.copy.principleHighlight && !lab.copy.principle.includes(lab.copy.principleHighlight))
      ctx.addIssue({
        code: 'custom',
        path: ['copy', 'principleHighlight'],
        message: 'Use a phrase from the principle',
      });
  })
  .transform((lab) => {
    const enabled = new Map(lab.sections.map((section) => [section.key, section.enabled]));
    return {
      ...lab,
      sections: LAB_SECTION_KEYS.map((key) => ({ key, enabled: enabled.get(key) ?? true })),
    };
  });

export const labDepthMapSchema = z.object({ mediaId: requiredUuid });

export const loginSchema = z.object({
  email: requiredText(254, { email: true }),
  password: requiredText(128),
});

export type ProfileData = z.infer<typeof profileSchema>;
export type ProjectData = z.infer<typeof projectSchema>;
export type SiteConfigData = z.infer<typeof siteConfigSchema>;
export type LabSettings = z.infer<typeof labSchema>;

export const SECTION_SCHEMAS = {
  experience: experienceSchema,
  skills: skillCategorySchema,
  skill: skillSchema,
  education: educationSchema,
  articles: articleSchema,
} as const;

/** Validates and normalizes; throws a 400 with per-field messages on failure. */
export function validate<S extends z.ZodTypeAny>(schema: S, value: unknown, prefix = ''): z.infer<S> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new ApiError(
      400,
      'Invalid content',
      prefix ? { [prefix.replace(/\.$/, '')]: 'must not be null' } : undefined,
    );
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.reduce<string>(
      (acc, part) =>
        typeof part === 'number' ? `${acc}[${part}]` : acc ? `${acc}.${String(part)}` : String(part),
      '',
    );
    const key = prefix + path || 'content';
    fields[key] ??= issue.message;
  }
  throw new ApiError(400, 'Please check the highlighted fields.', fields);
}

/** Reads stored JSON leniently (unknown fields dropped, defaults applied) without enforcing write rules. */
export function shape<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  // Stored content that predates a newer rule stays readable.
  return value as z.infer<S>;
}

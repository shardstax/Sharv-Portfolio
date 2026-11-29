'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FieldError, fieldError } from './field-error';
import { LabMediaField } from './lab-media-field';
import { LabMusicField } from './lab-music-field';
import { LabStoryField, moveItem, OrderButtons } from './lab-story-field';
import { currentRole, type StoryValues } from './lab/story';
import { RevisionHistory } from './revision-history';
import { mutate, uploadStudioMedia, validationErrors } from '@/lib/studio-api';
import type { ExperienceEntry, Profile } from '@/lib/types';
import type { LabSettings } from '@/server/validation';

type Draft = { lab: LabSettings; version: number; published: boolean };
type Action = 'save' | 'publish' | 'upload' | 'depth';
type ProjectChoice = { slug: string; title: string; published: boolean };
type ProjectDraft = { project: { slug: string; title: string }; published: boolean; deleted: boolean };

const endpoint = '/api/v1/admin/lab';
const sectionLabels = {
  boot: 'Boot',
  hero: 'Hero',
  experience: 'Experience',
  skills: 'Skills',
  work: 'Work',
  contact: 'Contact',
  portrait: 'Principle (finale)',
} satisfies Record<LabSettings['sections'][number]['key'], string>;
const words = [
  { key: 'heroKicker', label: 'Hero kicker', max: 80 },
  { key: 'heroTagline', label: 'Hero tagline', max: 160 },
  { key: 'scrollHint', label: 'Scroll hint', max: 60 },
  { key: 'principle', label: 'Principle', max: 240, rows: 3, hint: 'One line per row' },
  { key: 'principleHighlight', label: 'Principle highlight', max: 80 },
  { key: 'drives', label: 'Drives', max: 600, rows: 4 },
  { key: 'experienceTitle', label: 'Experience title', max: 80 },
  { key: 'skillsTitle', label: 'Skills title', max: 80 },
  { key: 'workTitle', label: 'Work title', max: 80 },
  { key: 'contactTitle', label: 'Contact title', max: 120 },
  { key: 'contactText', label: 'Contact text', max: 300, rows: 3 },
  { key: 'footerLine', label: 'Footer line', max: 120 },
] as const;
const portraitSlots = [
  ['frontMediaId', 'Front'],
  ['angleMediaId', 'Three-quarter'],
  ['depthMediaId', 'Depth map'],
] as const;

async function loadProjects(signal: AbortSignal) {
  const projects: ProjectChoice[] = [];
  for (let page = 0; ; page++) {
    const response = await fetch('/api/v1/admin/projects?sort=order&page=' + page, {
      cache: 'no-store',
      signal,
    });
    if (!response.ok) throw new Error('Could not load projects.');
    const drafts = (await response.json()) as ProjectDraft[];
    for (const { deleted, project, published } of drafts) {
      if (!deleted) projects.push({ slug: project.slug, title: project.title, published });
    }
    if (drafts.length < 50) return projects;
  }
}

async function readPublished<T>(resource: string, signal: AbortSignal): Promise<T | null> {
  const response = await fetch('/api/v1/public/' + resource, { cache: 'no-store', signal });
  return response.ok ? ((await response.json()) as T) : null;
}

function useLabProjects() {
  const [projects, setProjects] = useState<ProjectChoice[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    loadProjects(controller.signal)
      .then(setProjects)
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load projects.');
      });
    return () => controller.abort();
  }, []);
  return { projects, error };
}

function LabProjects({
  projects,
  error,
  selected,
  onChange,
}: {
  projects: ProjectChoice[] | null;
  error: string;
  selected: string[];
  onChange: (slugs: string[]) => void;
}) {
  if (!projects) return <p role="status">{error || 'Loading projects…'}</p>;
  if (!projects.length && !selected.length) return <p className="studio-muted">No projects yet.</p>;

  const bySlug = new Map<string, ProjectChoice>();
  for (const project of projects) {
    if (!bySlug.has(project.slug) || project.published) bySlug.set(project.slug, project);
  }

  const slugs = [...new Set([...selected, ...bySlug.keys()])];
  return (
    <ul className="studio-subsection">
      {slugs.map((slug, index) => {
        const checked = index < selected.length;
        const project = bySlug.get(slug);
        const label = project?.title || slug;
        return (
          <li className="studio-row-card" key={slug}>
            <div className="studio-section-heading">
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && selected.length >= 24}
                  onChange={() =>
                    onChange(checked ? selected.filter((value) => value !== slug) : [...selected, slug])
                  }
                />
                <span className="studio-lineup-title">
                  {label}
                  {!project?.published && <small>{project ? 'Draft' : 'Unavailable'}</small>}
                </span>
              </label>
              {checked && (
                <OrderButtons
                  label={label}
                  index={index}
                  count={selected.length}
                  onMove={(by) => onChange(moveItem(selected, index, by))}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function LabEditor() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState<LabSettings | null>(null);
  const [storyValues, setStoryValues] = useState<StoryValues>({});
  const [action, setAction] = useState<Action | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [depthError, setDepthError] = useState('');
  const { projects, error: projectsError } = useLabProjects();
  const dirty = !!form && !!draft && JSON.stringify(form) !== JSON.stringify(draft.lab);
  const busy = action !== null;

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!response.ok) throw new Error('Could not load Lab settings.');
        const data = (await response.json()) as Draft;
        setDraft(data);
        setForm(data.lab);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('Could not load Lab settings.');
      });
    return () => controller.abort();
  }, [router]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const profile = readPublished<Pick<Profile, 'name'>>('profile', signal);
    const sections = readPublished<{ experience: ExperienceEntry[] }>('sections', signal);
    Promise.allSettled([profile, sections]).then(([profile, sections]) => {
      if (signal.aborted) return;
      setStoryValues({
        name: profile.status === 'fulfilled' ? profile.value?.name : undefined,
        ...(sections.status === 'fulfilled' && currentRole(sections.value?.experience ?? [])),
      });
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function update<K extends keyof LabSettings>(key: K, value: LabSettings[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  function updateStory(story: LabSettings['story']) {
    if (story.length !== form?.story.length || story.some(({ id }, index) => id !== form?.story[index]?.id)) {
      setErrors((current) =>
        Object.fromEntries(
          Object.entries(current).filter(
            ([field]) => field !== 'lab.story' && !field.startsWith('lab.story['),
          ),
        ),
      );
    }
    update('story', story);
  }

  function setPortraitMedia(key: (typeof portraitSlots)[number][0], id: string | null) {
    setDepthError('');
    setForm((current) => (current ? { ...current, portrait: { ...current.portrait, [key]: id } } : current));
  }

  async function saveOrPublish(publish: boolean) {
    if (!form || !draft || busy || (publish ? dirty || draft.published : !dirty)) return;
    setAction(publish ? 'publish' : 'save');
    setMessage('');
    setErrors({});
    try {
      const response = await (publish
        ? mutate(endpoint + '/publish', 'POST', { version: draft.version })
        : mutate(endpoint, 'PUT', { lab: form, version: draft.version }));
      if (response.status === 409) {
        setMessage('The Lab draft changed elsewhere. Reload to continue.');
        return;
      }
      if (!response.ok) {
        setErrors(await validationErrors(response));
        setMessage(publish ? 'Could not publish Lab settings.' : 'Could not save Lab settings.');
        return;
      }
      const data = (await response.json()) as Draft;
      setDraft(data);
      setForm(data.lab);
      setMessage(publish ? 'Lab settings published.' : 'Lab draft saved.');
    } catch {
      setMessage('Could not connect to the API.');
    } finally {
      setAction(null);
    }
  }

  async function uploadImage(file: File, alt: string) {
    setAction('upload');
    try {
      return await uploadStudioMedia(file, alt);
    } finally {
      setAction(null);
    }
  }

  async function createDepthMap() {
    const mediaId = form?.portrait.frontMediaId;
    if (!mediaId || busy) return;
    setAction('depth');
    setDepthError('');
    try {
      const response = await mutate(endpoint + '/depth-map', 'POST', { mediaId });
      const result = (await response.json()) as { id?: string; message?: string };
      if (response.ok && result.id) {
        setPortraitMedia('depthMediaId', result.id);
      } else {
        setDepthError(result.message || 'Could not create a depth map.');
      }
    } catch {
      setDepthError('Could not create a depth map.');
    } finally {
      setAction(null);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveOrPublish(false);
  }

  const errorAt = (field: string) => fieldError(errors, 'lab.' + field);
  const publishedSlugs =
    projects && new Set(projects.filter(({ published }) => published).map(({ slug }) => slug));
  const labProjectCount = publishedSlugs
    ? form?.projects.length
      ? form.projects.filter((slug) => publishedSlugs.has(slug)).length
      : publishedSlugs.size
    : undefined;

  return (
    <div className="studio-wrap">
      <header className="studio-top">
        <h1>
          Lab<span>.</span>
        </h1>
      </header>
      {!form || !draft ? (
        <p role="status">{message || 'Loading…'}</p>
      ) : (
        <>
          <div className="studio-status">
            {dirty ? 'Unsaved changes' : draft.published ? 'Published' : 'Draft saved'}
          </div>
          <form className="studio-form studio-card" onSubmit={save}>
            <LabStoryField
              story={form.story}
              values={{ ...storyValues, projects: labProjectCount }}
              disabled={busy}
              errors={errors}
              onChange={updateStory}
            />
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>General</legend>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => update('enabled', e.target.checked)}
                />
                Enable the Lab
              </label>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.mainSiteLink}
                  onChange={(e) => update('mainSiteLink', e.target.checked)}
                />
                Show “Step inside” on the main site and the return link in the Lab footer
              </label>
              <label>
                Boot sequence
                <select
                  value={form.bootMode}
                  onChange={(e) => update('bootMode', e.target.value as LabSettings['bootMode'])}
                >
                  <option value="first-visit">First visit</option>
                  <option value="every-visit">Every visit</option>
                  <option value="off">Off</option>
                </select>
              </label>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.soundDefault}
                  onChange={(e) => update('soundDefault', e.target.checked)}
                />
                Enable sound by default
              </label>
              {(['accent', 'accentSecondary'] as const).map((key) => (
                <label key={key}>
                  {key === 'accent' ? 'Accent color' : 'Secondary accent color'}
                  <input type="color" value={form[key]} onChange={(e) => update(key, e.target.value)} />
                  <FieldError message={errorAt(key)} />
                </label>
              ))}
            </fieldset>
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>Music</legend>
              <LabMusicField
                mediaId={form.musicMediaId}
                volume={form.musicVolume}
                disabled={busy}
                error={errorAt('musicMediaId')}
                onChange={(id) => update('musicMediaId', id)}
                onVolume={(volume) => update('musicVolume', volume)}
              />
            </fieldset>
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>Sections</legend>
              <p className="studio-muted">The section order is fixed.</p>
              <div className="studio-lab-sections">
                {form.sections.map((section) => (
                  <label className="studio-check" key={section.key}>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={section.enabled}
                      disabled={section.key === 'hero' || section.key === 'contact'}
                      onChange={(e) =>
                        update(
                          'sections',
                          form.sections.map((item) =>
                            item.key === section.key ? { ...item, enabled: e.target.checked } : item,
                          ),
                        )
                      }
                    />
                    {sectionLabels[section.key]}
                  </label>
                ))}
              </div>
              <FieldError message={errorAt('validSections') || errorAt('sections')} />
            </fieldset>
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>Words</legend>
              {words.map((word) => {
                const props = {
                  value: form.copy[word.key],
                  maxLength: word.max,
                  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                    update('copy', { ...form.copy, [word.key]: e.target.value }),
                };
                return (
                  <label key={word.key}>
                    {word.label}
                    {'rows' in word ? <textarea rows={word.rows} {...props} /> : <input {...props} />}
                    {'hint' in word && <small>{word.hint}</small>}
                    <FieldError message={errorAt('copy.' + word.key)} />
                  </label>
                );
              })}
            </fieldset>
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>Portrait</legend>
              <label>
                Portrait description
                <input
                  value={form.portrait.alt}
                  maxLength={200}
                  onChange={(e) => update('portrait', { ...form.portrait, alt: e.target.value })}
                />
                <FieldError message={errorAt('portrait.alt')} />
              </label>
              {portraitSlots.map(([key, label]) => (
                <LabMediaField
                  key={key}
                  label={label}
                  mediaId={form.portrait[key]}
                  disabled={busy}
                  error={errorAt('portrait.' + key)}
                  onChange={(id) => setPortraitMedia(key, id)}
                  onUpload={uploadImage}
                >
                  {key === 'depthMediaId' && (
                    <>
                      <div className="studio-actions">
                        <button
                          className="button outline"
                          type="button"
                          disabled={busy || !form.portrait.frontMediaId}
                          onClick={createDepthMap}
                        >
                          Create depth map with AI
                        </button>
                      </div>
                      {action === 'depth' && <p role="status">Creating depth map…</p>}
                      <FieldError message={depthError} />
                    </>
                  )}
                </LabMediaField>
              ))}
            </fieldset>
            <fieldset className="studio-fieldset" disabled={busy}>
              <legend>Projects in the Lab</legend>
              <p className="studio-muted">None selected uses the main site&apos;s order</p>
              <LabProjects
                projects={projects}
                error={projectsError}
                selected={form.projects}
                onChange={(slugs) => update('projects', slugs)}
              />
              <FieldError message={errorAt('projects')} />
            </fieldset>
            <div className="studio-actions">
              <button className="button primary" disabled={busy || !dirty}>
                {action === 'save' ? 'Saving…' : 'Save draft'}
              </button>
              <button
                type="button"
                className="button outline"
                disabled={busy || dirty || draft.published}
                onClick={() => saveOrPublish(true)}
              >
                {action === 'publish' ? 'Publishing…' : 'Publish'}
              </button>
            </div>
            {message && (
              <p className="studio-message" role="status">
                {message}
              </p>
            )}
          </form>
          <RevisionHistory kind="lab" version={draft.version} disabled={dirty || busy} />
        </>
      )}
    </div>
  );
}

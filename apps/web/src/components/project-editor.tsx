'use client';
import { RevisionHistory } from '@/components/revision-history';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { csrf, mutate, validationErrors } from '@/lib/studio-api';
import { FieldError, fieldError } from '@/components/field-error';
import Image from 'next/image';
import { MediaPicker } from '@/components/media-picker';
import { CoverGenerator } from './cover-generator';
import { AiCoverGenerator } from './ai-cover-generator';
import { BlueprintPanel } from './blueprint-panel';
import { DeepDiveEditor, cleanDeepDive } from './deep-dive-editor';
import type { ProjectDetail } from '@/lib/types';
type SkillOption = { id: string; name: string; categoryId: string };
type Draft = {
  id: string;
  project: ProjectDetail;
  version: number;
  published: boolean;
  deleted: boolean;
  slugLocked: boolean;
};
const empty: ProjectDetail = {
  slug: '',
  title: '',
  summary: '',
  tags: [],
  sourceUrl: null,
  art: 'stay',
  sections: [],
  featured: false,
  sortOrder: 0,
  coverMediaId: null,
};
export function ProjectEditor() {
  const [preview, setPreview] = useState(false);
  const router = useRouter();
  const [items, setItems] = useState<Draft[]>([]);
  const [selected, setSelected] = useState<Draft | null>(null);
  const [form, setForm] = useState<ProjectDetail | null>(null);
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('order');
  const [skillOptions, setSkillOptions] = useState<SkillOption[]>([]);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAlt, setUploadAlt] = useState('');
  const [uploadTarget, setUploadTarget] = useState<'cover' | 'gallery'>('cover');
  const query = `/api/v1/admin/projects?page=${page}&sort=${sort}&search=${encodeURIComponent(search)}`;
  const load = useCallback(async () => {
    const r = await fetch(query, { cache: 'no-store' });
    if (r.status === 401) {
      router.replace('/studio/login');
      return;
    }
    if (!r.ok) throw Error();
    setItems((await r.json()) as Draft[]);
  }, [router, query]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(query, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw Error();
        setItems((await r.json()) as Draft[]);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setMessage('Could not load projects. Check the API connection.');
      });
    return () => controller.abort();
  }, [router, query]);
  const dirty =
    !!form &&
    (creating ||
      (!!selected &&
        JSON.stringify({
          ...form,
          tags: tags
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
        }) !== JSON.stringify(selected.project)));
  useEffect(() => {
    fetch('/api/v1/public/skills', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: SkillOption[]) => setSkillOptions(data))
      .catch(() => setMessage('Could not load published skills.'));
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function choose(item: Draft | null) {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    setSelected(item);
    setForm(item ? item.project : { ...empty });
    setTags(item ? item.project.tags.join(', ') : '');
    setCreating(!item);
    setMessage('');
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      const project = {
        ...form,
        tags: tags
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        sourceUrl: form.sourceUrl || null,
        liveUrl: form.liveUrl || null,
        highlights: (form.highlights ?? []).map((x) => x.trim()).filter(Boolean),
        deepDive: cleanDeepDive(form.deepDive),
      };
      const r = creating
        ? await mutate('/api/v1/admin/projects', 'POST', project)
        : await mutate('/api/v1/admin/projects/' + selected!.id, 'PUT', {
            project,
            version: selected!.version,
          });
      if (r.status === 409) {
        setMessage('The draft changed or its published slug cannot be changed. Reload and try again.');
        return;
      }
      if (!r.ok) {
        setErrors(await validationErrors(r));
        setMessage('Could not save. Check the fields, URL, and slug.');
        return;
      }
      const d = (await r.json()) as Draft;
      setSelected(d);
      setForm(d.project);
      setTags(d.project.tags.join(', '));
      setCreating(false);
      await load();
      setMessage('Draft saved. The public site has not changed.');
    } catch {
      setMessage('Could not connect to the API.');
    } finally {
      setBusy(false);
    }
  }
  async function action(name: 'publish' | 'unpublish' | 'delete' | 'restore') {
    if (!selected || dirty) return;
    if (
      (name === 'unpublish' || name === 'delete') &&
      !window.confirm(
        name === 'delete' ? 'Remove this project from the public site?' : 'Unpublish this project?',
      )
    )
      return;
    setBusy(true);
    setMessage('');
    try {
      const r = await mutate(`/api/v1/admin/projects/${selected.id}/${name}`, 'POST', {
        version: selected.version,
      });
      if (r.status === 409) {
        setMessage('This draft changed or its slug is already in use. Reload and try again.');
        return;
      }
      if (!r.ok) throw Error();
      const d = (await r.json()) as Draft;
      setSelected(d);
      setForm(d.project);
      await load();
      setMessage(
        name === 'publish'
          ? 'Project published.'
          : name === 'unpublish'
            ? 'Project unpublished.'
            : name === 'delete'
              ? 'Project removed.'
              : 'Project restored.',
      );
    } catch {
      setMessage('Could not complete the action. Try again.');
    } finally {
      setBusy(false);
    }
  }
  async function storeImage(file: File, alt: string) {
    const t = await csrf();
    const body = new FormData();
    body.set('file', file);
    body.set('altText', alt.trim());
    const r = await fetch('/api/v1/admin/media', {
      method: 'POST',
      headers: { [t.headerName]: t.token },
      body,
    });
    if (!r.ok) throw Error('Upload failed');
    return (await r.json()) as { id: string; altText: string };
  }
  async function saveCover(file: File, alt: string) {
    setBusy(true);
    try {
      const asset = await storeImage(file, alt);
      setForm((current) =>
        current ? { ...current, coverMediaId: asset.id, coverAlt: asset.altText } : current,
      );
      setMessage('Illustration saved privately. Save and publish the project to make it live.');
    } finally {
      setBusy(false);
    }
  }
  async function upload() {
    if (!form || !uploadFile || !uploadAlt.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      const asset = await storeImage(uploadFile, uploadAlt);
      setForm(
        uploadTarget === 'cover'
          ? { ...form, coverMediaId: asset.id, coverAlt: asset.altText }
          : { ...form, gallery: [...(form.gallery ?? []), { id: asset.id, alt: asset.altText }] },
      );
      setUploadFile(null);
      setUploadAlt('');
      setMessage('Image uploaded privately. Save and publish the project to show it publicly.');
    } catch {
      setMessage('Could not upload the image.');
    } finally {
      setBusy(false);
    }
  }
  function section(index: number, key: 'heading' | 'body', value: string) {
    if (form)
      setForm({ ...form, sections: form.sections.map((s, i) => (i === index ? { ...s, [key]: value } : s)) });
  }
  return (
    <div className="studio-wrap studio-wide">
      <header className="studio-top">
        <div>
          <h1>
            Projects<span>.</span>
          </h1>
          <p className="studio-muted">Draft and publish your selected work.</p>
        </div>
      </header>
      <div className="project-editor-layout">
        <aside className="studio-projects">
          <button type="button" className="button primary" disabled={busy} onClick={() => choose(null)}>
            New project +
          </button>
          <label className="studio-list-filter">
            Search projects
            <input
              value={search}
              maxLength={100}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <label className="studio-list-filter">
            Sort
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(0);
              }}
            >
              <option value="order">Display order</option>
              <option value="name">Name</option>
            </select>
          </label>
          {items.map((item) => (
            <button
              type="button"
              key={item.id}
              disabled={busy}
              onClick={() => choose(item)}
              className={'studio-project-item ' + (selected?.id === item.id ? 'active' : '')}
            >
              <strong>{item.project.title}</strong>
              <small>{item.deleted ? 'Removed' : item.published ? 'Published' : 'Draft'}</small>
            </button>
          ))}
          {items.length === 0 && <p className="studio-list-empty">{message || 'No projects found.'}</p>}
          <div className="studio-list-pages">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button type="button" disabled={items.length < 50} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </aside>
        <div>
          {!form ? (
            <div className="studio-card studio-muted">Select a project or create a new one.</div>
          ) : (
            <>
              <div className="studio-status">
                <span>
                  {dirty
                    ? 'Unsaved changes'
                    : selected?.deleted
                      ? 'Removed'
                      : selected?.published
                        ? 'Published / draft'
                        : 'Draft'}
                </span>
              </div>
              <button
                type="button"
                className="button outline"
                aria-expanded={preview}
                onClick={() => setPreview(!preview)}
              >
                {preview ? 'Close draft preview' : 'Preview draft'}
              </button>
              {preview && (
                <article className="studio-card studio-draft-preview">
                  <p className="eyebrow">Private draft preview</p>
                  <h2>{form.title || 'Untitled project'}</h2>
                  <p>{form.summary}</p>
                  <div className="chips">
                    {tags
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean)
                      .map((tag, i) => (
                        <span className="chip" key={i}>
                          {tag}
                        </span>
                      ))}
                  </div>
                  {form.coverMediaId && (
                    <div className="studio-media-preview">
                      <Image
                        src={'/api/v1/admin/media/' + form.coverMediaId}
                        alt={form.coverAlt || 'Project cover'}
                        fill
                        sizes="500px"
                        unoptimized
                      />
                    </div>
                  )}
                  {form.sections.map((section, i) => (
                    <section key={i}>
                      <h3>{section.heading}</h3>
                      <p>{section.body}</p>
                    </section>
                  ))}
                  {(form.gallery ?? []).map((image) => (
                    <div className="studio-media-preview" key={image.id}>
                      <Image
                        src={'/api/v1/admin/media/' + image.id}
                        alt={image.alt}
                        fill
                        sizes="500px"
                        unoptimized
                      />
                    </div>
                  ))}
                </article>
              )}
              <form onSubmit={save} className="studio-form studio-card">
                <label>
                  Title
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    maxLength={120}
                    required
                  />
                  <FieldError message={fieldError(errors, creating ? 'title' : 'project.title')} />
                </label>
                <label>
                  URL slug
                  <input
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    maxLength={100}
                    required
                    disabled={!!selected?.slugLocked}
                  />
                  <FieldError message={fieldError(errors, creating ? 'slug' : 'project.slug')} />
                  <small>Lowercase words separated by hyphens. Published slugs cannot yet be changed.</small>
                </label>
                <label>
                  Summary
                  <textarea
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                    maxLength={500}
                    rows={3}
                    required
                  />
                  <FieldError message={fieldError(errors, creating ? 'summary' : 'project.summary')} />
                </label>
                <label>
                  Technologies, separated by commas
                  <input value={tags} onChange={(e) => setTags(e.target.value)} />
                  <FieldError message={fieldError(errors, creating ? 'tags' : 'project.tags')} />
                </label>
                <label>
                  Source URL (optional)
                  <input
                    type="url"
                    value={form.sourceUrl || ''}
                    onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                    placeholder="https://"
                  />
                  <FieldError message={fieldError(errors, creating ? 'sourceUrl' : 'project.sourceUrl')} />
                </label>
                <label>
                  Live URL (optional, shown as a Live demo button)
                  <input
                    type="url"
                    value={form.liveUrl || ''}
                    onChange={(e) => setForm({ ...form, liveUrl: e.target.value || null })}
                    placeholder="https://"
                  />
                  <FieldError message={fieldError(errors, creating ? 'liveUrl' : 'project.liveUrl')} />
                </label>
                <label>
                  Card highlights (optional, up to 3 short lines, one per line)
                  <textarea
                    rows={3}
                    value={(form.highlights ?? []).join('\n')}
                    onChange={(e) => setForm({ ...form, highlights: e.target.value.split('\n').slice(0, 3) })}
                    placeholder={'Zero double bookings under concurrent load\nPayments survive Kafka outages'}
                  />
                  <FieldError message={fieldError(errors, creating ? 'highlights' : 'project.highlights')} />
                </label>
                <div className="studio-inline">
                  <label>
                    Artwork
                    <select
                      value={form.art}
                      onChange={(e) => setForm({ ...form, art: e.target.value as 'stay' | 'geo' })}
                    >
                      <option value="stay">Availability grid</option>
                      <option value="geo">Radar contours</option>
                    </select>
                  </label>
                </div>
                <p className="studio-muted">
                  Order and homepage visibility are set in Settings → Project lineup.
                </p>
                <fieldset className="studio-relations">
                  <legend>Connected skills</legend>
                  <p className="studio-muted">
                    Select published skills used by this project. These links power the constellation.
                  </p>
                  {skillOptions.map((skill) => (
                    <label className="studio-check" key={skill.id}>
                      <input
                        type="checkbox"
                        checked={(form.skillIds ?? []).includes(skill.id)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            skillIds: e.target.checked
                              ? [...(form.skillIds ?? []), skill.id]
                              : (form.skillIds ?? []).filter((id) => id !== skill.id),
                          })
                        }
                      />
                      {skill.name}
                    </label>
                  ))}
                  {(form.skillIds ?? [])
                    .filter((id) => !skillOptions.some((skill) => skill.id === id))
                    .map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="text-link"
                        onClick={() =>
                          setForm({ ...form, skillIds: (form.skillIds ?? []).filter((x) => x !== id) })
                        }
                      >
                        Remove unavailable skill {id.slice(0, 8)}
                      </button>
                    ))}
                </fieldset>
                <div className="studio-media">
                  <h2>Cover image</h2>
                  <CoverGenerator
                    key={selected?.id ?? 'new-cover'}
                    title={form.title}
                    disabled={busy}
                    onSave={saveCover}
                  />
                  <AiCoverGenerator
                    key={'ai-' + (selected?.id ?? 'new-cover')}
                    title={form.title}
                    summary={form.summary}
                    disabled={busy}
                    onSave={saveCover}
                  />
                  <p className="studio-muted">
                    Optional. Upload a genuine project image; it remains private until this project is
                    published.
                  </p>
                  {form.coverMediaId && (
                    <>
                      <div className="studio-media-preview">
                        <Image
                          src={'/api/v1/admin/media/' + form.coverMediaId}
                          alt={form.coverAlt || 'Project cover'}
                          fill
                          sizes="500px"
                          unoptimized
                        />
                      </div>
                      <label>
                        Cover image alt text
                        <input
                          value={form.coverAlt || ''}
                          onChange={(e) => setForm({ ...form, coverAlt: e.target.value })}
                          maxLength={250}
                          required
                        />
                      </label>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setForm({ ...form, coverMediaId: null, coverAlt: null })}
                      >
                        Remove cover
                      </button>
                    </>
                  )}
                  <div className="studio-gallery">
                    {(form.gallery ?? []).map((image, index) => (
                      <div className="studio-case-section" key={image.id}>
                        <div className="studio-media-preview">
                          <Image
                            src={'/api/v1/admin/media/' + image.id}
                            alt={image.alt}
                            fill
                            sizes="500px"
                            unoptimized
                          />
                        </div>
                        <label>
                          Gallery image alt text
                          <input
                            required
                            maxLength={250}
                            value={image.alt}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                gallery: (form.gallery ?? []).map((item, i) =>
                                  i === index ? { ...item, alt: e.target.value } : item,
                                ),
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() =>
                            setForm({
                              ...form,
                              gallery: (form.gallery ?? []).filter((item) => item.id !== image.id),
                            })
                          }
                        >
                          Remove gallery image
                        </button>
                      </div>
                    ))}
                  </div>
                  <label>
                    Use image as
                    <select
                      value={uploadTarget}
                      onChange={(e) => setUploadTarget(e.target.value as 'cover' | 'gallery')}
                    >
                      <option value="cover">Cover</option>
                      <option value="gallery">Gallery image</option>
                    </select>
                  </label>
                  <MediaPicker
                    type="image"
                    disabled={busy || (uploadTarget === 'gallery' && (form.gallery?.length ?? 0) >= 12)}
                    onSelect={(asset) => {
                      if (
                        uploadTarget === 'gallery' &&
                        (form.gallery ?? []).some((image) => image.id === asset.id)
                      ) {
                        setMessage('This image is already in the gallery.');
                        return;
                      }
                      setForm(
                        uploadTarget === 'cover'
                          ? { ...form, coverMediaId: asset.id, coverAlt: asset.altText }
                          : {
                              ...form,
                              gallery: [...(form.gallery ?? []), { id: asset.id, alt: asset.altText }],
                            },
                      );
                    }}
                  />
                  <label>
                    Choose image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <label>
                    Image description
                    <input
                      value={uploadAlt}
                      maxLength={250}
                      onChange={(e) => setUploadAlt(e.target.value)}
                      placeholder="Describe the image"
                    />
                  </label>
                  <button
                    type="button"
                    className="button outline"
                    disabled={
                      busy ||
                      !uploadFile ||
                      !uploadAlt.trim() ||
                      (uploadTarget === 'gallery' && (form.gallery?.length ?? 0) >= 12)
                    }
                    onClick={upload}
                  >
                    Upload image
                  </button>
                </div>
                <DeepDiveEditor
                  value={form.deepDive}
                  onChange={(deepDive) => setForm({ ...form, deepDive })}
                  projectId={creating ? null : (selected?.id ?? null)}
                  disabled={busy}
                  error={
                    Object.entries(errors)
                      .filter(([k]) => k.includes('deepDive'))
                      .map(([, v]) => v)[0]
                  }
                />
                <div className="studio-sections">
                  <div className="studio-section-heading">
                    <h2>Case study</h2>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setForm({ ...form, sections: [...form.sections, { heading: '', body: '' }] })
                      }
                    >
                      Add section +
                    </button>
                  </div>
                  {form.sections.map((s, i) => (
                    <div className="studio-case-section" key={i}>
                      <label>
                        Heading
                        <input
                          value={s.heading}
                          maxLength={120}
                          required
                          onChange={(e) => section(i, 'heading', e.target.value)}
                        />
                      </label>
                      <label>
                        Body
                        <textarea
                          value={s.body}
                          maxLength={5000}
                          required
                          rows={4}
                          onChange={(e) => section(i, 'body', e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          setForm({ ...form, sections: form.sections.filter((_, n) => n !== i) })
                        }
                      >
                        Remove section
                      </button>
                    </div>
                  ))}
                </div>
                <div className="studio-actions">
                  <button className="button primary" disabled={busy || !dirty || !!selected?.deleted}>
                    Save draft
                  </button>
                  {selected && !selected.deleted && (
                    <>
                      <button
                        type="button"
                        className="button outline"
                        disabled={busy || dirty}
                        onClick={() => action('publish')}
                      >
                        Publish
                      </button>
                      {selected.published && (
                        <button
                          type="button"
                          className="button outline"
                          disabled={busy || dirty}
                          onClick={() => action('unpublish')}
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        className="button outline"
                        disabled={busy || dirty}
                        onClick={() => action('delete')}
                      >
                        Remove
                      </button>
                    </>
                  )}
                  {selected?.deleted && (
                    <button
                      type="button"
                      className="button outline"
                      disabled={busy || dirty}
                      onClick={() => action('restore')}
                    >
                      Restore
                    </button>
                  )}
                </div>
                {message && (
                  <p role="status" className="studio-message">
                    {message}
                  </p>
                )}
              </form>
              {selected && !creating && (
                <BlueprintPanel
                  key={'blueprint-' + selected.id}
                  projectId={selected.id}
                  title={form.title}
                  sourceUrl={selected.project.sourceUrl}
                  dirty={dirty}
                />
              )}
              {selected && (
                <RevisionHistory
                  key={selected.id}
                  kind="projects"
                  id={selected.id}
                  version={selected.version}
                  disabled={dirty || busy || selected.deleted}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

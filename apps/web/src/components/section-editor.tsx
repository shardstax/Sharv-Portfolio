'use client';
import { RevisionHistory } from '@/components/revision-history';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mutate, validationErrors } from '@/lib/studio-api';
import { FieldError, fieldError } from '@/components/field-error';
import ReactMarkdown from 'react-markdown';
import Image from 'next/image';
import { MediaPicker } from '@/components/media-picker';
import { SkillsEditor } from '@/components/skills-editor';
type Kind = 'experience' | 'skills' | 'skill' | 'education' | 'articles';
type MediaRef = { id: string; alt: string };
type Item = Record<string, string | string[] | number | null | MediaRef[]>;
type Draft = {
  id: string;
  item: Item;
  version: number;
  published: boolean;
  deleted: boolean;
  slugLocked: boolean;
};
type Field = { key: string; label: string; multiline?: boolean; list?: boolean; optional?: boolean };
const definitions: Record<Kind, { label: string; fields: Field[]; initial: Item }> = {
  experience: {
    label: 'Experience',
    fields: [
      { key: 'title', label: 'Role' },
      { key: 'organization', label: 'Organization' },
      { key: 'location', label: 'Location' },
      { key: 'period', label: 'Period' },
      { key: 'summary', label: 'Summary', multiline: true },
      {
        key: 'achievements',
        label: 'Key contributions, one per line (the first 3 show by default)',
        multiline: true,
        list: true,
      },
      {
        key: 'details',
        label: 'More detail (optional, shown when a visitor expands the role)',
        multiline: true,
        optional: true,
      },
    ],
    initial: {
      title: '',
      organization: '',
      location: '',
      period: '',
      summary: '',
      achievements: [],
      details: '',
      sortOrder: 0,
      skillIds: [],
    },
  },
  skills: {
    label: 'Skills',
    fields: [
      { key: 'name', label: 'Category name' },
      { key: 'description', label: 'Description', multiline: true },
    ],
    initial: { name: '', description: '', icon: '\u25c7', sortOrder: 0 },
  },
  skill: {
    label: 'Skills',
    fields: [
      { key: 'name', label: 'Skill name' },
      { key: 'categoryId', label: 'Category' },
    ],
    initial: { name: '', categoryId: '', sortOrder: 0 },
  },
  articles: {
    label: 'Journal',
    fields: [
      { key: 'title', label: 'Title' },
      { key: 'slug', label: 'URL slug' },
      { key: 'excerpt', label: 'Excerpt', multiline: true },
      { key: 'category', label: 'Category' },
      { key: 'tags', label: 'Tags, one per line', multiline: true, list: true },
      { key: 'bodyMarkdown', label: 'Article (Markdown)', multiline: true },
    ],
    initial: {
      title: '',
      slug: '',
      excerpt: '',
      category: 'Engineering',
      tags: [],
      bodyMarkdown: '',
      sortOrder: 0,
      coverMediaId: null,
      coverAlt: null,
      attachments: [],
    },
  },
  education: {
    label: 'Education',
    fields: [
      { key: 'institution', label: 'Institution' },
      { key: 'credential', label: 'Credential' },
      { key: 'location', label: 'Location' },
      { key: 'period', label: 'Period' },
    ],
    initial: { institution: '', credential: '', location: '', period: '', sortOrder: 0 },
  },
};
export function SectionEditor() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>('experience');
  const [items, setItems] = useState<Draft[]>([]);
  const [selected, setSelected] = useState<Draft | null>(null);
  const [form, setForm] = useState<Item | null>(null);
  const [listText, setListText] = useState('');
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('order');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [publishedSkills, setPublishedSkills] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const def = definitions[kind];
  const listField = def.fields.find((f) => f.list);
  const normalized =
    form && listField
      ? {
          ...form,
          [listField.key]: listText
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
        }
      : form;
  const dirty =
    !!form && (creating || (!!selected && JSON.stringify(normalized) !== JSON.stringify(selected.item)));
  const listUrl = (k: Kind) =>
    `/api/v1/admin/sections/${k}?page=${page}&sort=${sort}&search=${encodeURIComponent(search)}`;
  async function refresh(k: Kind) {
    const r = await fetch(listUrl(k), { cache: 'no-store' });
    if (r.status === 401) {
      router.replace('/studio/login');
      return;
    }
    if (!r.ok) throw Error();
    setItems((await r.json()) as Draft[]);
  }
  useEffect(() => {
    if (kind === 'skills') return;
    const controller = new AbortController();
    fetch(`/api/v1/admin/sections/${kind}?page=${page}&sort=${sort}&search=${encodeURIComponent(search)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw Error();
        setItems((await r.json()) as Draft[]);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setMessage('Could not load content. Check the API connection.');
      });
    return () => controller.abort();
  }, [kind, router, page, search, sort]);
  useEffect(() => {
    if (kind === 'experience') {
      fetch('/api/v1/public/skills', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: { id: string; name: string }[]) => setPublishedSkills(data))
        .catch(() => setMessage('Could not load published skills.'));
      return;
    }
    if (kind !== 'skill') return;
    fetch('/api/v1/public/skill-categories', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: { id: string; name: string }[]) => setCategories(data))
      .catch(() => setMessage('Could not load skill categories.'));
  }, [kind]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function switchKind(k: Kind) {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    setKind(k);
    setPage(0);
    setSearch('');
    setSort('order');
    setForm(null);
    setSelected(null);
    setCreating(false);
    setMessage('');
  }
  function choose(d: Draft | null) {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    const item = d ? d.item : { ...def.initial };
    setSelected(d);
    setForm(item);
    setListText(listField ? (item[listField.key] as string[]).join('\n') : '');
    setCreating(!d);
    setMessage('');
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!normalized) return;
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      const base = '/api/v1/admin/sections/' + kind;
      const r = creating
        ? await mutate(base, 'POST', normalized)
        : await mutate(base + '/' + selected!.id, 'PUT', { item: normalized, version: selected!.version });
      if (r.status === 409) {
        setMessage('This draft changed elsewhere. Reload to continue.');
        return;
      }
      if (!r.ok) {
        setErrors(await validationErrors(r));
        setMessage('Could not save. Check the fields and lengths.');
        return;
      }
      const d = (await r.json()) as Draft;
      setSelected(d);
      setForm(d.item);
      setListText(listField ? (d.item[listField.key] as string[]).join('\n') : '');
      setCreating(false);
      await refresh(kind);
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
      !window.confirm('Remove this item from the public site?')
    )
      return;
    setBusy(true);
    setMessage('');
    try {
      const r = await mutate(`/api/v1/admin/sections/${kind}/${selected.id}/${name}`, 'POST', {
        version: selected.version,
      });
      if (!r.ok) throw Error();
      const d = (await r.json()) as Draft;
      setSelected(d);
      setForm(d.item);
      await refresh(kind);
      setMessage(
        name === 'publish'
          ? 'Published.'
          : name === 'restore'
            ? 'Restored.'
            : 'Removed from the public site.',
      );
    } catch {
      setMessage('Could not complete the action. Reload and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="studio-wrap studio-wide">
      <header className="studio-top">
        <div>
          <h1>
            Content<span>.</span>
          </h1>
          <p className="studio-muted">Manage experience, skills, education, and journal drafts.</p>
        </div>
      </header>
      <div className="studio-tabs">
        {(Object.keys(definitions) as Kind[])
          .filter((k) => k !== 'skill')
          .map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => switchKind(k)}>
              {definitions[k].label}
            </button>
          ))}
      </div>
      {kind === 'skills' ? (
        <SkillsEditor />
      ) : (
        <div className="project-editor-layout">
          <aside className="studio-projects">
            <button type="button" className="button primary" onClick={() => choose(null)}>
              New item +
            </button>
            <label className="studio-list-filter">
              Search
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
            {items.map((d) => (
              <button
                type="button"
                key={d.id}
                className={'studio-project-item ' + (selected?.id === d.id ? 'active' : '')}
                onClick={() => choose(d)}
              >
                <strong>{String(d.item.title || d.item.name || d.item.institution)}</strong>
                <small>{d.deleted ? 'Removed' : d.published ? 'Published' : 'Draft'}</small>
              </button>
            ))}
            {items.length === 0 && <p className="studio-list-empty">{message || 'No items found.'}</p>}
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
              <div className="studio-card studio-muted">Select an item or create a new one.</div>
            ) : (
              <>
                <div className="studio-status">
                  {dirty
                    ? 'Unsaved changes'
                    : selected?.deleted
                      ? 'Removed'
                      : selected?.published
                        ? 'Published / draft'
                        : 'Draft'}
                </div>
                <form className="studio-form studio-card" onSubmit={save}>
                  {def.fields.map((f) => (
                    <label key={f.key}>
                      {f.label}
                      {f.key === 'categoryId' ? (
                        <select
                          required
                          value={String(form[f.key] ?? '')}
                          onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                        >
                          <option value="">Select a published category</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      ) : f.multiline ? (
                        <textarea
                          required={!f.list && !f.optional}
                          rows={f.list ? 5 : 3}
                          value={f.list ? listText : String(form[f.key] ?? '')}
                          onChange={(e) =>
                            f.list
                              ? setListText(e.target.value)
                              : setForm({ ...form, [f.key]: e.target.value })
                          }
                        />
                      ) : (
                        <input
                          required
                          disabled={f.key === 'slug' && !!selected?.slugLocked}
                          pattern={f.key === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
                          value={String(form[f.key] ?? '')}
                          onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                        />
                      )}
                      <FieldError message={fieldError(errors, f.key)} />
                    </label>
                  ))}
                  {kind === 'experience' && (
                    <fieldset className="studio-relations">
                      <legend>Skills used in this role</legend>
                      <p className="studio-muted">
                        Link published skills to this experience. They form real connections in the public
                        engineering mesh.
                      </p>
                      {publishedSkills.map((skill) => (
                        <label className="studio-check" key={skill.id}>
                          <input
                            type="checkbox"
                            checked={((form.skillIds as string[] | undefined) ?? []).includes(skill.id)}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                skillIds: e.target.checked
                                  ? [...((form.skillIds as string[] | undefined) ?? []), skill.id]
                                  : ((form.skillIds as string[] | undefined) ?? []).filter(
                                      (id) => id !== skill.id,
                                    ),
                              })
                            }
                          />
                          {skill.name}
                        </label>
                      ))}
                      {publishedSkills.length === 0 && (
                        <span className="studio-muted">Publish skills first to link them here.</span>
                      )}
                    </fieldset>
                  )}
                  {kind === 'articles' && (
                    <div className="studio-media">
                      <h2>Article images</h2>
                      <p className="studio-muted">
                        Choose private library images for the cover or Markdown. Images become public only
                        when the article and Journal are published.
                      </p>
                      {!!form.coverMediaId && (
                        <>
                          <div className="studio-media-preview">
                            <Image
                              src={'/api/v1/admin/media/' + String(form.coverMediaId)}
                              alt={String(form.coverAlt || 'Article cover')}
                              fill
                              sizes="500px"
                              unoptimized
                            />
                          </div>
                          <label>
                            Cover alt text
                            <input
                              required
                              maxLength={250}
                              value={String(form.coverAlt || '')}
                              onChange={(e) => setForm({ ...form, coverAlt: e.target.value })}
                            />
                          </label>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => setForm({ ...form, coverMediaId: null, coverAlt: null })}
                          >
                            Remove article cover
                          </button>
                        </>
                      )}
                      <MediaPicker
                        type="image"
                        disabled={busy}
                        onSelect={(asset) =>
                          setForm({ ...form, coverMediaId: asset.id, coverAlt: asset.altText })
                        }
                      />
                      <h3>Images for Markdown</h3>
                      {((form.attachments as MediaRef[] | undefined) ?? []).map((image, i) => (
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
                            Image description
                            <input
                              required
                              maxLength={250}
                              value={image.alt}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  attachments: ((form.attachments as MediaRef[]) ?? []).map((item, n) =>
                                    n === i ? { ...item, alt: e.target.value } : item,
                                  ),
                                })
                              }
                            />
                          </label>
                          <code>{'![' + image.alt + '](/api/v1/public/media/' + image.id + ')'}</code>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() =>
                              setForm({
                                ...form,
                                attachments: ((form.attachments as MediaRef[]) ?? []).filter(
                                  (item) => item.id !== image.id,
                                ),
                              })
                            }
                          >
                            Remove image
                          </button>
                        </div>
                      ))}
                      <MediaPicker
                        type="image"
                        disabled={busy || ((form.attachments as MediaRef[] | undefined)?.length ?? 0) >= 12}
                        onSelect={(asset) => {
                          const current = (form.attachments as MediaRef[] | undefined) ?? [];
                          if (current.some((item) => item.id === asset.id)) {
                            setMessage('This image is already attached.');
                            return;
                          }
                          setForm({
                            ...form,
                            attachments: [...current, { id: asset.id, alt: asset.altText }],
                          });
                        }}
                      />
                      <a href="/studio/media" className="text-link">
                        Upload more files in Media
                      </a>
                    </div>
                  )}
                  {kind === 'articles' && (
                    <div className="journal-preview">
                      <p className="eyebrow">DRAFT PREVIEW</p>
                      <h2>{String(form.title || 'Untitled')}</h2>
                      <div className="article-prose">
                        <ReactMarkdown skipHtml>
                          {String(form.bodyMarkdown || '').replaceAll(
                            '/api/v1/public/media/',
                            '/api/v1/admin/media/',
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                  <label>
                    Display order
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={Number(form.sortOrder ?? 0)}
                      onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    />
                  </label>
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
                {selected && (
                  <RevisionHistory
                    key={selected.id}
                    kind={kind}
                    id={selected.id}
                    version={selected.version}
                    disabled={dirty || busy || selected.deleted}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

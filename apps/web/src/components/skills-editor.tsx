'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mutate } from '@/lib/studio-api';

type Draft<T> = {
  id: string;
  item: T;
  version: number;
  published: boolean;
  deleted: boolean;
  unpublished?: boolean;
};
type CategoryItem = { name: string; description: string | null; icon: string; sortOrder: number };
type SkillItem = { name: string; categoryId: string; sortOrder: number };
type Category = Draft<CategoryItem>;
type Skill = Draft<SkillItem>;
type Editing = { kind: 'category' | 'skill'; id: string } | null;

/** Not live yet: never published, or changed since it was published. */
const pending = (d: Draft<unknown>) => !d.deleted && (!d.published || !!d.unpublished);
const nextOrder = (items: { item: { sortOrder: number } }[], step: number) =>
  Math.min(10000, Math.max(-step, ...items.map((i) => i.item.sortOrder)) + step);
const base = '/api/v1/admin/sections/';

async function loadAll<T>(kind: 'skills' | 'skill'): Promise<Draft<T>[]> {
  const all: Draft<T>[] = [];
  for (let page = 0; page < 20; page++) {
    const r = await fetch(`${base}${kind}?page=${page}&sort=order`, { cache: 'no-store' });
    if (r.status === 401) throw new Error('auth');
    if (!r.ok) throw new Error('load');
    const rows = (await r.json()) as Draft<T>[];
    all.push(...rows);
    if (rows.length < 50) break;
  }
  return all;
}

async function reason(r: Response) {
  try {
    const body = (await r.json()) as { message?: string; fieldErrors?: Record<string, string> };
    const field = Object.values(body.fieldErrors ?? {})[0];
    return field ?? body.message ?? '';
  } catch {
    return '';
  }
}

/**
 * One place for categories and the skills inside them. Each category is a card; skills are chips you can
 * add, rename, move and remove. Nothing goes live until "Publish changes".
 */
export function SkillsEditor() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [fields, setFields] = useState({ name: '', description: '', categoryId: '' });
  const [adding, setAdding] = useState<Record<string, string>>({});
  const [newCategory, setNewCategory] = useState<{ name: string; description: string } | null>(null);

  const load = useCallback(
    () => Promise.all([loadAll<CategoryItem>('skills'), loadAll<SkillItem>('skill')]),
    [],
  );
  const apply = useCallback(([c, s]: [Category[], Skill[]]) => {
    setCategories(c);
    setSkills(s);
    setLoaded(true);
  }, []);
  const failedLoad = useCallback(
    (error: Error) => {
      if (error.message === 'auth') router.replace('/studio/login');
      else setMessage('Could not load skills. Check the API connection.');
    },
    [router],
  );

  useEffect(() => {
    let live = true;
    load()
      .then((result) => {
        if (live) apply(result);
      })
      .catch((error) => {
        if (live) failedLoad(error);
      });
    return () => {
      live = false;
    };
  }, [load, apply, failedLoad]);

  const active = categories.filter((c) => !c.deleted);
  const activeIds = new Set(active.map((c) => c.id));
  const liveSkills = skills.filter((s) => !s.deleted);
  const orphans = liveSkills.filter((s) => !activeIds.has(s.item.categoryId));
  const changes = [
    ...active.filter(pending),
    ...liveSkills.filter((s) => activeIds.has(s.item.categoryId) && pending(s)),
  ];
  const removed = [
    ...categories
      .filter((c) => c.deleted)
      .map((c) => ({ kind: 'skills' as const, id: c.id, version: c.version, name: c.item.name })),
    ...skills
      .filter((s) => s.deleted)
      .map((s) => ({ kind: 'skill' as const, id: s.id, version: s.version, name: s.item.name })),
  ];

  async function run(task: () => Promise<Response | void>, done = '') {
    setBusy(true);
    setMessage('');
    try {
      const response = await task();
      if (response && !response.ok) {
        const why = await reason(response);
        setMessage(
          response.status === 409
            ? 'That changed somewhere else, so the list was reloaded. Try again.'
            : why
              ? `Not saved: ${why}`
              : 'That did not work. Try again.',
        );
        apply(await load());
        return false;
      }
      apply(await load());
      if (done) setMessage(done);
      return true;
    } catch (error) {
      if ((error as Error).message === 'auth') router.replace('/studio/login');
      else setMessage('Could not reach the API.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const exists = (name: string, except?: string) =>
    liveSkills.some((s) => s.id !== except && s.item.name.trim().toLowerCase() === name.trim().toLowerCase());

  async function addSkill(category: Category) {
    const name = (adding[category.id] ?? '').trim();
    if (!name) return;
    if (exists(name)) {
      setMessage(`${name} is already in your list.`);
      return;
    }
    const mine = liveSkills.filter((s) => s.item.categoryId === category.id);
    const ok = await run(
      () => mutate(base + 'skill', 'POST', { name, categoryId: category.id, sortOrder: nextOrder(mine, 1) }),
      `Added ${name}. Publish changes to make it live.`,
    );
    if (ok) setAdding((a) => ({ ...a, [category.id]: '' }));
  }

  async function addCategory() {
    if (!newCategory?.name.trim()) return;
    const ok = await run(
      () =>
        mutate(base + 'skills', 'POST', {
          name: newCategory.name.trim(),
          description: newCategory.description.trim(),
          icon: '◇',
          sortOrder: nextOrder(active, 10),
        }),
      `Added ${newCategory.name.trim()}. Add skills to it, then publish.`,
    );
    if (ok) setNewCategory(null);
  }

  function startEdit(kind: 'category' | 'skill', id: string) {
    if (kind === 'skill') {
      const s = skills.find((x) => x.id === id)!;
      setFields({ name: s.item.name, description: '', categoryId: s.item.categoryId });
    } else {
      const c = categories.find((x) => x.id === id)!;
      setFields({ name: c.item.name, description: c.item.description ?? '', categoryId: '' });
    }
    setEditing({ kind, id });
    setMessage('');
  }

  async function saveEdit() {
    if (!editing) return;
    const name = fields.name.trim();
    if (!name) return;
    if (editing.kind === 'skill') {
      const s = skills.find((x) => x.id === editing.id)!;
      if (exists(name, s.id)) {
        setMessage(`${name} is already in your list.`);
        return;
      }
      if (
        await run(
          () =>
            mutate(`${base}skill/${s.id}`, 'PUT', {
              item: { ...s.item, name, categoryId: fields.categoryId },
              version: s.version,
            }),
          'Saved. Publish changes to make it live.',
        )
      )
        setEditing(null);
    } else {
      const c = categories.find((x) => x.id === editing.id)!;
      if (
        await run(
          () =>
            mutate(`${base}skills/${c.id}`, 'PUT', {
              item: { ...c.item, name, description: fields.description.trim() },
              version: c.version,
            }),
          'Saved. Publish changes to make it live.',
        )
      )
        setEditing(null);
    }
  }

  async function remove(kind: 'skills' | 'skill', id: string, version: number, name: string) {
    if (
      !window.confirm(
        `Remove ${name}? It disappears from the public site straight away. You can restore it below.`,
      )
    )
      return;
    if (await run(() => mutate(`${base}${kind}/${id}/delete`, 'POST', { version }), `Removed ${name}.`))
      setEditing(null);
  }

  async function restore(item: (typeof removed)[number]) {
    await run(
      () => mutate(`${base}${item.kind}/${item.id}/restore`, 'POST', { version: item.version }),
      `Restored ${item.name}.`,
    );
  }

  async function move(index: number, by: number) {
    const order = [...active].sort((a, b) => a.item.sortOrder - b.item.sortOrder || a.id.localeCompare(b.id));
    const [item] = order.splice(index, 1);
    order.splice(index + by, 0, item);
    const targets = order
      .map((c, i) => ({ c, order: i * 10 }))
      .filter(({ c, order: o }) => c.item.sortOrder !== o);
    await run(async () => {
      for (const { c, order: o } of targets) {
        const r = await mutate(`${base}skills/${c.id}`, 'PUT', {
          item: { ...c.item, sortOrder: o },
          version: c.version,
        });
        if (!r.ok) return r;
      }
    }, 'Order changed. Publish changes to make it live.');
  }

  async function publishAll() {
    setBusy(true);
    setMessage('');
    try {
      // Categories first: a skill can only go live inside a published category.
      const queue = [
        ...active.filter(pending).map((c) => ({ kind: 'skills', d: c as Draft<unknown>, name: c.item.name })),
        ...liveSkills
          .filter((s) => activeIds.has(s.item.categoryId) && pending(s))
          .map((s) => ({ kind: 'skill', d: s as Draft<unknown>, name: s.item.name })),
      ];
      for (const { kind, d, name } of queue) {
        const r = await mutate(`${base}${kind}/${d.id}/publish`, 'POST', { version: d.version });
        if (!r.ok) {
          setMessage(`Could not publish ${name}: ${(await reason(r)) || 'try again'}.`);
          apply(await load());
          return;
        }
      }
      apply(await load());
      setMessage(
        `Published ${queue.length} ${queue.length === 1 ? 'change' : 'changes'}. They are live now.`,
      );
    } catch {
      setMessage('Could not reach the API.');
    } finally {
      setBusy(false);
    }
  }

  if (!loaded)
    return (
      <div className="studio-card studio-muted" role="status">
        {message || 'Loading skills…'}
      </div>
    );

  const ordered = [...active].sort((a, b) => a.item.sortOrder - b.item.sortOrder || a.id.localeCompare(b.id));

  const skillEditor = (skill: Skill) => (
    <form
      className="skills-edit"
      onSubmit={(e) => {
        e.preventDefault();
        void saveEdit();
      }}
    >
      <label>
        Skill name
        <input
          value={fields.name}
          maxLength={40}
          onChange={(e) => setFields({ ...fields, name: e.target.value })}
          autoFocus
        />
      </label>
      <label>
        Category
        <select
          value={fields.categoryId}
          onChange={(e) => setFields({ ...fields, categoryId: e.target.value })}
        >
          {ordered.map((c) => (
            <option key={c.id} value={c.id}>
              {c.item.name}
            </option>
          ))}
        </select>
      </label>
      <div className="studio-actions">
        <button className="button primary" disabled={busy || !fields.name.trim()}>
          Save
        </button>
        <button type="button" className="button outline" onClick={() => setEditing(null)}>
          Cancel
        </button>
        <button
          type="button"
          className="button danger"
          disabled={busy}
          onClick={() => remove('skill', skill.id, skill.version, skill.item.name)}
        >
          Remove skill
        </button>
      </div>
    </form>
  );

  const chips = (list: Skill[]) => (
    <>
      <ul className="skills-chips">
        {list.map((skill) => (
          <li key={skill.id}>
            <button
              type="button"
              className="skills-chip"
              data-pending={pending(skill)}
              aria-expanded={editing?.kind === 'skill' && editing.id === skill.id}
              title={pending(skill) ? 'Not published yet. Click to edit.' : 'Click to rename, move or remove'}
              onClick={() => startEdit('skill', skill.id)}
            >
              {skill.item.name}
            </button>
          </li>
        ))}
        {!list.length && <li className="studio-muted">No skills yet.</li>}
      </ul>
      {editing?.kind === 'skill' &&
        list.some((s) => s.id === editing.id) &&
        skillEditor(list.find((s) => s.id === editing.id)!)}
    </>
  );

  return (
    <div className="skills-studio">
      <div className="skills-bar studio-card">
        <p>
          <strong>{active.length}</strong> {active.length === 1 ? 'category' : 'categories'} ·{' '}
          <strong>{liveSkills.length}</strong> skills
          <span className="studio-muted"> · Dashed skills are not live yet.</span>
        </p>
        <div className="studio-actions">
          <button
            type="button"
            className="button outline"
            disabled={busy}
            onClick={() => setNewCategory(newCategory ? null : { name: '', description: '' })}
          >
            New category +
          </button>
          <button
            type="button"
            className="button primary"
            disabled={busy || !changes.length}
            onClick={publishAll}
          >
            {changes.length
              ? `Publish ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}`
              : 'Everything is published'}
          </button>
        </div>
      </div>
      {message && (
        <p role="status" className="studio-message">
          {message}
        </p>
      )}

      {newCategory && (
        <form
          className="skills-edit studio-card"
          onSubmit={(e) => {
            e.preventDefault();
            void addCategory();
          }}
        >
          <label>
            Category name
            <input
              value={newCategory.name}
              maxLength={100}
              onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
              placeholder="e.g. Cloud & DevOps"
              autoFocus
            />
          </label>
          <label>
            Short description (optional)
            <input
              value={newCategory.description}
              maxLength={300}
              onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
            />
          </label>
          <div className="studio-actions">
            <button className="button primary" disabled={busy || !newCategory.name.trim()}>
              Add category
            </button>
            <button type="button" className="button outline" onClick={() => setNewCategory(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {ordered.map((category, index) => {
        const mine = liveSkills.filter((s) => s.item.categoryId === category.id);
        const editingThis = editing?.kind === 'category' && editing.id === category.id;
        return (
          <section className="skills-cat studio-card" key={category.id} aria-label={category.item.name}>
            <header>
              <div>
                <h2>
                  {category.item.name}
                  {pending(category) && <span className="skills-badge">not live yet</span>}
                </h2>
                {category.item.description && <p className="studio-muted">{category.item.description}</p>}
              </div>
              <div className="skills-tools">
                <button
                  type="button"
                  className="button outline"
                  disabled={busy || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${category.item.name} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="button outline"
                  disabled={busy || index === ordered.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${category.item.name} down`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="button outline"
                  disabled={busy}
                  onClick={() => (editingThis ? setEditing(null) : startEdit('category', category.id))}
                >
                  {editingThis ? 'Close' : 'Edit category'}
                </button>
              </div>
            </header>
            {editingThis && (
              <form
                className="skills-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveEdit();
                }}
              >
                <label>
                  Category name
                  <input
                    value={fields.name}
                    maxLength={100}
                    onChange={(e) => setFields({ ...fields, name: e.target.value })}
                    autoFocus
                  />
                </label>
                <label>
                  Short description (optional)
                  <input
                    value={fields.description}
                    maxLength={300}
                    onChange={(e) => setFields({ ...fields, description: e.target.value })}
                  />
                </label>
                <div className="studio-actions">
                  <button className="button primary" disabled={busy || !fields.name.trim()}>
                    Save
                  </button>
                  <button type="button" className="button outline" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    disabled={busy || mine.length > 0}
                    title={mine.length ? 'Move or remove its skills first' : undefined}
                    onClick={() => remove('skills', category.id, category.version, category.item.name)}
                  >
                    Remove category
                  </button>
                  {mine.length > 0 && <span className="studio-muted">Move or remove its skills first.</span>}
                </div>
              </form>
            )}
            {chips(mine)}
            <form
              className="skills-add"
              onSubmit={(e) => {
                e.preventDefault();
                void addSkill(category);
              }}
            >
              <label className="studio-sr">Add a skill to {category.item.name}</label>
              <input
                value={adding[category.id] ?? ''}
                maxLength={40}
                placeholder="Add a skill and press Enter"
                aria-label={`Add a skill to ${category.item.name}`}
                onChange={(e) => setAdding((a) => ({ ...a, [category.id]: e.target.value }))}
              />
              <button className="button outline" disabled={busy || !(adding[category.id] ?? '').trim()}>
                Add
              </button>
            </form>
          </section>
        );
      })}

      {!ordered.length && (
        <p className="studio-card studio-muted">No categories yet. Create one to start adding skills.</p>
      )}

      {orphans.length > 0 && (
        <section className="skills-cat studio-card" aria-label="Skills without a category">
          <header>
            <div>
              <h2>Without a category</h2>
              <p className="studio-muted">
                Their category was removed. Move them to a category to show them again.
              </p>
            </div>
          </header>
          {chips(orphans)}
        </section>
      )}

      {removed.length > 0 && (
        <details className="skills-removed studio-card">
          <summary>Removed ({removed.length})</summary>
          <ul>
            {removed.map((item) => (
              <li key={item.kind + item.id}>
                <span>
                  {item.name}
                  <small className="studio-muted"> · {item.kind === 'skills' ? 'category' : 'skill'}</small>
                </span>
                <button
                  type="button"
                  className="button outline"
                  disabled={busy}
                  onClick={() => restore(item)}
                  aria-label={`Restore ${item.name}`}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

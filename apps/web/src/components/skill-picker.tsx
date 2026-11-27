'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export type SkillOption = { id: string; name: string; categoryId: string };
type CategoryOption = { id: string; name: string };

/** Published skills and their categories, for pickers. */
export function useSkillOptions() {
  const [skills, setSkills] = useState<SkillOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const get = <T,>(url: string) =>
      fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject()));
    Promise.all([
      get<SkillOption[]>('/api/v1/public/skills'),
      get<CategoryOption[]>('/api/v1/public/skill-categories'),
    ])
      .then(([s, c]) => {
        setSkills(s);
        setCategories(c);
      })
      .catch(() => setFailed(true));
  }, []);
  return { skills, categories, failed };
}

/**
 * Selected skills as removable chips, plus a dropdown of the remaining published skills, grouped by category.
 * New skills are created on the Skills page.
 */
export function SkillPicker({
  legend,
  hint,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { skills, categories, failed } = useSkillOptions();
  const byId = new Map(skills.map((s) => [s.id, s]));
  const available = skills.filter((s) => !value.includes(s.id));
  const groups = categories
    .map((c) => ({ category: c, skills: available.filter((s) => s.categoryId === c.id) }))
    .filter((g) => g.skills.length);

  return (
    <fieldset className="skill-picker">
      <legend>{legend}</legend>
      {hint && <p className="studio-muted">{hint}</p>}
      <ul className="skill-picker-chips" aria-label="Selected skills">
        {value.map((id) => {
          const skill = byId.get(id);
          const name = skill?.name ?? 'Unavailable skill';
          return (
            <li key={id} className="skill-picker-chip" data-missing={!skill}>
              <span>{name}</span>
              <button
                type="button"
                aria-label={`Remove ${name}`}
                title={`Remove ${name}`}
                onClick={() => onChange(value.filter((x) => x !== id))}
              >
                ×
              </button>
            </li>
          );
        })}
        {!value.length && <li className="studio-muted">No skills selected.</li>}
      </ul>
      <div className="skill-picker-add">
        <select
          aria-label={`Add a skill: ${legend}`}
          value=""
          disabled={!available.length}
          onChange={(e) => e.target.value && onChange([...value, e.target.value])}
        >
          <option value="">
            {failed
              ? 'Could not load skills'
              : available.length
                ? 'Add a skill…'
                : skills.length
                  ? 'All skills added'
                  : 'No published skills yet'}
          </option>
          {groups.map((g) => (
            <optgroup key={g.category.id} label={g.category.name}>
              {g.skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Link href="/studio/skills" className="text-link">
          Create or manage skills
        </Link>
      </div>
    </fieldset>
  );
}

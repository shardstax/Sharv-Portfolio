'use client';

import { MarkdownField } from '@/components/markdown-field';

const MAX_POINTS = 20;

/** A list of short Markdown points, each in its own box, with reorder and remove. */
export function ContributionsEditor({
  legend,
  hint,
  value,
  onChange,
}: {
  legend: string;
  hint: string;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const set = (i: number, text: string) => onChange(value.map((v, n) => (n === i ? text : v)));
  function move(i: number, by: number) {
    const next = [...value];
    const [item] = next.splice(i, 1);
    next.splice(i + by, 0, item);
    onChange(next);
  }
  return (
    <fieldset className="contributions">
      <legend>{legend}</legend>
      <p className="studio-muted">{hint}</p>
      <ol>
        {value.map((point, i) => (
          <li key={i}>
            <span className="contributions-number" aria-hidden="true">
              {i + 1}
            </span>
            <MarkdownField
              compact
              inline
              label={`Contribution ${i + 1}`}
              value={point}
              rows={3}
              maxLength={600}
              onChange={(text) => set(i, text)}
            />
            <div className="contributions-tools">
              <button
                type="button"
                aria-label={`Move contribution ${i + 1} up`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move contribution ${i + 1} down`}
                disabled={i === value.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Remove contribution ${i + 1}`}
                onClick={() => onChange(value.filter((_, n) => n !== i))}
              >
                ×
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="button outline"
        disabled={value.length >= MAX_POINTS}
        onClick={() => onChange([...value, ''])}
      >
        Add contribution +
      </button>
    </fieldset>
  );
}

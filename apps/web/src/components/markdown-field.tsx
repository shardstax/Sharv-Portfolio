'use client';

import { useId, useRef, useState } from 'react';
import { Markdown } from '@/components/markdown';

type Edit = { before: string; after: string; placeholder: string };
const TOOLS: { label: string; title: string; edit: Edit }[] = [
  { label: 'B', title: 'Bold', edit: { before: '**', after: '**', placeholder: 'bold text' } },
  { label: 'I', title: 'Italic', edit: { before: '*', after: '*', placeholder: 'italic text' } },
  { label: '</>', title: 'Code', edit: { before: '`', after: '`', placeholder: 'code' } },
  { label: 'Link', title: 'Link', edit: { before: '[', after: '](https://)', placeholder: 'link text' } },
];

/** A Markdown text box: formatting buttons, and a Write/Preview switch. Stores plain Markdown text. */
export function MarkdownField({
  label,
  value,
  onChange,
  rows = 3,
  required = false,
  maxLength,
  inline = false,
  compact = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  required?: boolean;
  maxLength?: number;
  /** Inline Markdown only (bold, italic, code, links): for single points. */
  inline?: boolean;
  /** Hide the visible label (a screen-reader label is still set). */
  compact?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);

  function apply({ before, after, placeholder }: Edit) {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    onChange(value.slice(0, start) + before + selected + after + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }
  function bullet() {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    onChange(value.slice(0, lineStart) + '- ' + value.slice(lineStart));
    requestAnimationFrame(() => el.focus());
  }

  return (
    <div className="md-field">
      <div className="md-field-head">
        <label htmlFor={id} className={compact ? 'studio-sr' : undefined}>
          {label}
        </label>
        <div className="md-field-tools" role="toolbar" aria-label={`Formatting for ${label}`}>
          {!preview &&
            TOOLS.map((t) => (
              <button
                key={t.title}
                type="button"
                title={t.title}
                aria-label={t.title}
                onClick={() => apply(t.edit)}
              >
                {t.label}
              </button>
            ))}
          {!preview && !inline && (
            <button type="button" title="Bullet list" aria-label="Bullet list" onClick={bullet}>
              • List
            </button>
          )}
          <button type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>
            {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>
      {preview ? (
        <div className="md-field-preview" aria-live="polite">
          {value.trim() ? (
            <Markdown inline={inline}>{value}</Markdown>
          ) : (
            <span className="studio-muted">Nothing to preview yet.</span>
          )}
        </div>
      ) : (
        <textarea
          id={id}
          ref={ref}
          rows={rows}
          required={required}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

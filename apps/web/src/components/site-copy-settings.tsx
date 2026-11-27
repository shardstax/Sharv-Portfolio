'use client';

import { COPY_DEFAULTS, COPY_LABELS, type CopyKey, type SiteCopy } from '@/lib/site-copy';

/** Settings → Site text: every heading and short text on the public site. Blank fields use the shown default. */
export function SiteCopySettings({
  value,
  disabled,
  onChange,
}: {
  value: SiteCopy;
  disabled: boolean;
  onChange: (next: SiteCopy) => void;
}) {
  return (
    <div className="studio-copy">
      <h2 className="studio-subtitle">Site text</h2>
      <p className="studio-muted">
        Headings and short texts on the public site. Wrap a word in *asterisks* to highlight it. Leave a field
        blank to use the default shown.
      </p>
      {(Object.keys(COPY_DEFAULTS) as CopyKey[]).map((key) => {
        const long = key === 'contactText' || key === 'projectsIntro' || key === 'contactTitle';
        const props = {
          value: value[key] ?? '',
          disabled,
          placeholder: COPY_DEFAULTS[key],
          maxLength: long ? 300 : 120,
          onChange: (e: { target: { value: string } }) => onChange({ ...value, [key]: e.target.value }),
        };
        return (
          <label key={key}>
            {COPY_LABELS[key]}
            {long ? <textarea rows={2} {...props} /> : <input {...props} />}
          </label>
        );
      })}
    </div>
  );
}

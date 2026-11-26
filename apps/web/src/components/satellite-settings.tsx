'use client';

import Image from 'next/image';
import { MediaPicker } from './media-picker';
import type { SatelliteConfig } from '@/lib/types';

const empty: SatelliteConfig = { beforeId: null, beforeAlt: '', afterId: null, afterAlt: '', projectSlug: '' };

export function SatelliteSettings({ value, onChange, disabled }: {
  value?: SatelliteConfig | null;
  onChange: (value: SatelliteConfig | null) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="studio-section-setting">
      <legend>The Satellite Reveal</legend>
      <label className="studio-check"><input type="checkbox" checked={!!value} disabled={disabled}
        onChange={event => onChange(event.currentTarget.checked ? empty : null)} /> Enable the comparison</label>
      {value && <>
        <p className="studio-muted">Choose aligned images of the same area with matching dimensions. Upload the files in Media first. Published comparisons are available on the <a className="text-link" href="/satellite-reveal" target="_blank" rel="noreferrer">standalone comparison page</a>.</p>
        <label>Before image description<input required maxLength={250} value={value.beforeAlt} onChange={event => onChange({ ...value, beforeAlt: event.currentTarget.value })} /></label>
        <MediaPicker type="image" label={value.beforeId ? 'Replace before image' : 'Choose before image'} disabled={disabled}
          onSelect={asset => onChange({ ...value, beforeId: asset.id, beforeAlt: asset.altText })} />
        {value.beforeId && <div className="studio-media-preview"><Image src={'/api/v1/admin/media/' + value.beforeId} alt={value.beforeAlt} fill sizes="500px" unoptimized /></div>}
        <label>After image description<input required maxLength={250} value={value.afterAlt} onChange={event => onChange({ ...value, afterAlt: event.currentTarget.value })} /></label>
        <MediaPicker type="image" label={value.afterId ? 'Replace after image' : 'Choose after image'} disabled={disabled}
          onSelect={asset => onChange({ ...value, afterId: asset.id, afterAlt: asset.altText })} />
        {value.afterId && <div className="studio-media-preview"><Image src={'/api/v1/admin/media/' + value.afterId} alt={value.afterAlt} fill sizes="500px" unoptimized /></div>}
        <label>Related project slug (optional)<input value={value.projectSlug ?? ''} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} onChange={event => onChange({ ...value, projectSlug: event.currentTarget.value })} /></label>
        <label>Comparison caption<textarea maxLength={300} rows={2} value={value.caption ?? ''} onChange={event => onChange({ ...value, caption: event.currentTarget.value })} /></label>
        <label>Image credit<input maxLength={160} value={value.credit ?? ''} onChange={event => onChange({ ...value, credit: event.currentTarget.value })} /></label>
        <label>Source URL (optional)<input type="url" maxLength={500} pattern="https://.+" value={value.sourceUrl ?? ''} onChange={event => onChange({ ...value, sourceUrl: event.currentTarget.value || null })} /></label>
      </>}
    </fieldset>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { radarBands } from './project-visuals';

const templateLabels = { stay: 'Availability grid', geo: 'Radar contours' };
type Template = keyof typeof templateLabels;

function draw(canvas: HTMLCanvasElement, template: Template, title: string, accent: string, variant: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(0, 0, 960, 600);
  gradient.addColorStop(0, '#101513');
  gradient.addColorStop(1, '#23362f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 960, 600);
  ctx.fillStyle = '#f3f1e7';
  ctx.font = '600 38px system-ui';
  ctx.fillText(title || templateLabels[template], 45, 75, 870);
  ctx.font = '16px monospace';
  ctx.fillStyle = accent;
  ctx.fillText('ILLUSTRATIVE DATA', 45, 552);

  if (template === 'stay') {
    ctx.font = '20px monospace';
    for (let column = 0; column < 7; column++) {
      const x = 118 + column * 105;
      ctx.fillStyle = '#f3f1e7';
      ctx.fillText(['M', 'T', 'W', 'T', 'F', 'S', 'S'][column], x + 32, 167);
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = (column * 7 + row * 11 + variant * 3) % 13 < 7 ? accent : '#334239';
        ctx.fillRect(x, 195 + row * 85, 84, 64);
      }
    }
    return;
  }

  ctx.save();
  ctx.translate(120, 120);
  ctx.strokeStyle = '#6ca995';
  ctx.lineWidth = 2;
  for (const band of radarBands) ctx.stroke(new Path2D(band));
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.65;
  ctx.translate(variant * 15, 0);
  ctx.fill(new Path2D('M240 132 Q300 100 366 169 T495 224 Q461 273 396 240 T257 211 Z'));
  ctx.restore();
}

export function CoverGenerator({
  title,
  disabled,
  onSave,
}: {
  title: string;
  disabled: boolean;
  onSave: (file: File, alt: string) => Promise<void>;
}) {
  const [template, setTemplate] = useState<Template>('stay');
  const [label, setLabel] = useState('');
  const [accent, setAccent] = useState('#defb7d');
  const [variant, setVariant] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvas.current) draw(canvas.current, template, label.trim() || title, accent, variant);
  }, [template, label, title, accent, variant]);

  async function save() {
    if (!canvas.current || saving) return;
    setSaving(true);
    setError('');
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not render the PNG.');
      const alt = (label.trim() || title || 'Project') + ' · ' + templateLabels[template] + ' illustration';
      await onSave(new File([blob], 'project-cover.png', { type: 'image/png' }), alt);
    } catch {
      setError('Could not create the cover. Check the media connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="studio-section-setting">
      <summary>Create an illustration</summary>
      <label>
        Template
        <select value={template} onChange={(event) => setTemplate(event.currentTarget.value as Template)}>
          <option value="stay">Availability grid</option>
          <option value="geo">Radar contours</option>
        </select>
      </label>
      <label>
        Illustration label
        <input
          value={label}
          placeholder={title || 'Project title'}
          maxLength={100}
          onChange={(event) => setLabel(event.currentTarget.value)}
        />
      </label>
      <label>
        Illustration color
        <input type="color" value={accent} onChange={(event) => setAccent(event.currentTarget.value)} />
      </label>
      <canvas
        ref={canvas}
        width={960}
        height={600}
        aria-label={templateLabels[template] + ' illustration preview'}
        style={{ width: '100%', height: 'auto' }}
      />
      <div className="studio-actions">
        <button
          type="button"
          className="button outline"
          disabled={disabled || saving}
          onClick={() => setVariant((variant + 1) % 5)}
        >
          Change pattern
        </button>
        <button type="button" className="button primary" disabled={disabled || saving} onClick={save}>
          {saving ? 'Saving…' : 'Use as cover'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { mutate } from '@/lib/studio-api';

const endpoint = '/api/v1/admin/cover-generation';
const styles = [
  ['EDITORIAL', 'Editorial illustration'],
  ['SYSTEM_DIAGRAM', 'Abstract system diagram'],
  ['CONTOUR', 'Abstract contour illustration'],
] as const;

export function AiCoverGenerator({
  title,
  summary,
  disabled,
  onSave,
}: {
  title: string;
  summary: string;
  disabled: boolean;
  onSave: (file: File, alt: string) => Promise<void>;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [style, setStyle] = useState<(typeof styles)[number][0]>('EDITORIAL');
  const [file, setFile] = useState<Blob | null>(null);
  const [source, setSource] = useState('');
  const [preview, setPreview] = useState('');
  const [alt, setAlt] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const input = { title: title.trim(), summary: summary.trim(), style };
  const current = JSON.stringify(input);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return false;
        return ((await response.json()) as { enabled: boolean }).enabled;
      })
      .then(setAvailable)
      .catch(() => {
        if (!controller.signal.aborted) setAvailable(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function generate() {
    setBusy(true);
    setMessage('');
    try {
      const response = await mutate(endpoint, 'POST', input);
      if (!response.ok) {
        if (response.status === 429)
          throw new Error('The image provider limit was reached. Try again later.');
        if (response.status === 409) throw new Error('A cover is already being generated.');
        throw new Error('Generation failed. Check the API key and model access before retrying.');
      }
      const image = await response.blob();
      setFile(image);
      setPreview(URL.createObjectURL(image));
      setSource(current);
      setAlt('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not generate a cover.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!file || !alt.trim() || source !== current) return;
    setBusy(true);
    setMessage('');
    try {
      await onSave(new File([file], 'ai-project-cover.jpg', { type: 'image/jpeg' }), alt.trim());
      setFile(null);
      setPreview('');
      setSource('');
    } catch {
      setMessage('Could not save the preview to the media library. Try using the same preview again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="studio-section-setting">
      <summary>Generate with AI</summary>
      {available === null && <p role="status">Checking image generation…</p>}
      {available === false && (
        <p className="studio-muted">Set the server’s OpenAI API key to enable AI illustration.</p>
      )}
      {available && (
        <>
          <p className="studio-muted">
            Each generation sends the title and summary to OpenAI and requests one paid illustration. Review
            it before attaching it to your draft.
          </p>
          <label>
            Art direction
            <select
              disabled={busy || disabled}
              value={style}
              onChange={(event) => setStyle(event.currentTarget.value as typeof style)}
            >
              {styles.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button outline"
            type="button"
            disabled={busy || disabled || !input.title || !input.summary}
            onClick={generate}
          >
            {busy ? 'Working…' : file ? 'Generate another' : 'Generate one preview'}
          </button>
          {file && preview && (
            <>
              <div className="studio-media-preview">
                <Image src={preview} alt="Generated cover preview" fill sizes="500px" unoptimized />
              </div>
              {source !== current && (
                <p role="status">
                  The project details or art direction changed. Generate a new preview to use it.
                </p>
              )}
              <label>
                AI cover image description
                <input value={alt} maxLength={250} onChange={(event) => setAlt(event.currentTarget.value)} />
              </label>
              <button
                type="button"
                className="button primary"
                disabled={busy || disabled || !alt.trim() || source !== current}
                onClick={save}
              >
                Use AI cover
              </button>
            </>
          )}
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </details>
  );
}

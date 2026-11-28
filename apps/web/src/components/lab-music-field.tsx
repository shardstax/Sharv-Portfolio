'use client';

import { useRef, useState } from 'react';
import { FieldError } from './field-error';
import { MediaPicker } from './media-picker';
import { uploadStudioMedia } from '@/lib/studio-api';

/** The Lab's soundtrack: an uploaded MP3 or M4A, played once a visitor enters with sound. */
export function LabMusicField({
  mediaId,
  volume,
  disabled,
  error,
  onChange,
  onVolume,
}: {
  mediaId: string | null;
  volume: number;
  disabled: boolean;
  error?: string;
  onChange: (id: string | null) => void;
  onVolume: (volume: number) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  async function upload() {
    if (!file || !title.trim()) return;
    setUploading(true);
    setUploadError('');
    try {
      onChange((await uploadStudioMedia(file, title)).id);
      setFile(null);
      setTitle('');
      if (fileInput.current) fileInput.current.value = '';
    } catch {
      setUploadError('Could not upload the track. Use an MP3 or M4A up to 15 MB.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="studio-row-card">
      <strong>Soundtrack</strong>
      {mediaId ? (
        <audio controls preload="none" src={'/api/v1/admin/media/' + mediaId}>
          <track kind="captions" />
        </audio>
      ) : (
        <p className="studio-muted">
          No track yet. Visitors get a quiet ambient tone when they enable sound.
        </p>
      )}
      <div className="studio-actions">
        <MediaPicker type="audio" disabled={disabled} onSelect={(asset) => onChange(asset.id)} />
        {mediaId && (
          <button className="text-link" type="button" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      <details>
        <summary>Upload a track</summary>
        <div className="studio-subsection">
          <label>
            Audio file
            <input
              ref={fileInput}
              type="file"
              accept="audio/mpeg,audio/mp4,.mp3,.m4a"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            Track title
            <input value={title} maxLength={250} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <div className="studio-actions">
            <button
              className="button outline"
              type="button"
              disabled={disabled || !file || !title.trim()}
              onClick={upload}
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
          </div>
          <FieldError message={uploadError} />
        </div>
      </details>
      <label>
        Volume: {Math.round(volume * 100)}%
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          disabled={disabled}
          onChange={(event) => onVolume(Number(event.target.value))}
        />
      </label>
      <p className="studio-muted">Use music you have the rights to publish, such as a royalty-free track.</p>
      <FieldError message={error} />
    </div>
  );
}

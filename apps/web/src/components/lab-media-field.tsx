'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { FieldError } from './field-error';
import { MediaPicker } from './media-picker';

export function LabThumbnail({ mediaId }: { mediaId: string }) {
  return (
    <Image
      src={'/api/v1/admin/media/' + mediaId}
      width={120}
      height={90}
      style={{ objectFit: 'contain', width: 120, height: 90 }}
      alt=""
      unoptimized
    />
  );
}

export function LabMediaField({
  label,
  mediaId,
  disabled,
  error,
  onChange,
  onUpload,
  children,
}: {
  label: string;
  mediaId: string | null;
  disabled: boolean;
  error?: string;
  onChange: (id: string | null) => void;
  onUpload: (file: File, alt: string) => Promise<{ id: string }>;
  children?: React.ReactNode;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  async function upload() {
    if (!file || !alt.trim()) return;
    setUploading(true);
    setUploadError('');
    try {
      onChange((await onUpload(file, alt)).id);
      setFile(null);
      setAlt('');
      if (fileInput.current) fileInput.current.value = '';
    } catch {
      setUploadError('Could not upload the image. Use a PNG, JPEG, or WebP up to 10 MB.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="studio-row-card">
      <strong>{label}</strong>
      {mediaId && <LabThumbnail mediaId={mediaId} />}
      <div className="studio-actions">
        <MediaPicker type="image" disabled={disabled} onSelect={(asset) => onChange(asset.id)} />
        {mediaId && (
          <button className="text-link" type="button" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      <details>
        <summary>Upload an image</summary>
        <div className="studio-subsection">
          <label>
            Image file
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            Image description
            <input value={alt} maxLength={250} onChange={(event) => setAlt(event.target.value)} />
          </label>
          <div className="studio-actions">
            <button
              className="button outline"
              type="button"
              disabled={disabled || !file || !alt.trim()}
              onClick={upload}
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
          </div>
          <FieldError message={uploadError} />
        </div>
      </details>
      <FieldError message={error} />
      {children}
    </div>
  );
}

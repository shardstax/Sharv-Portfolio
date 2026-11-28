'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { csrf, mutate } from '@/lib/studio-api';
type Asset = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  deleted: boolean;
  usageCount: number;
};
export function MediaLibrary() {
  const router = useRouter();
  const [items, setItems] = useState<Asset[]>([]);
  const [page, setPage] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function refresh() {
    const r = await fetch('/api/v1/admin/media?page=' + page, { cache: 'no-store' });
    if (r.status === 401) {
      router.replace('/studio/login');
      return;
    }
    if (!r.ok) throw Error();
    setItems((await r.json()) as Asset[]);
  }
  useEffect(() => {
    fetch('/api/v1/admin/media?page=' + page, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw Error();
        setItems((await r.json()) as Asset[]);
      })
      .catch(() => setMessage('Could not load media.'));
  }, [page, router]);
  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const element = e.currentTarget;
    if (!file || !alt.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      const t = await csrf();
      const body = new FormData();
      body.set('file', file);
      body.set('altText', alt.trim());
      const r = await fetch('/api/v1/admin/media', {
        method: 'POST',
        headers: { [t.headerName]: t.token },
        body,
      });
      if (!r.ok) {
        setMessage('Upload failed. Use a valid image under 10 MB or PDF under 15 MB.');
        return;
      }
      setFile(null);
      setAlt('');
      element.reset();
      if (page === 0) await refresh();
      else setPage(0);
      setMessage('Uploaded privately. Add it to a draft and publish to make it public.');
    } catch {
      setMessage('Could not upload the file.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="studio-wrap studio-wide">
      <header className="studio-top">
        <div>
          <h1>
            Media<span>.</span>
          </h1>
          <p className="studio-muted">Manage private uploads and their descriptions.</p>
        </div>
      </header>
      <form className="studio-card studio-form" onSubmit={upload}>
        <label>
          File
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,audio/mpeg,audio/mp4,.mp3,.m4a"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
        </label>
        <label>
          Description
          <input maxLength={250} value={alt} onChange={(e) => setAlt(e.target.value)} required />
        </label>
        <button className="button primary" disabled={busy || !file || !alt.trim()}>
          Upload privately
        </button>
        {message && (
          <p role="status" className="studio-message">
            {message}
          </p>
        )}
      </form>
      <div className="media-grid">
        {items.map((asset) => (
          <MediaCard
            key={asset.id + ':' + asset.altText + ':' + asset.deleted}
            asset={asset}
            onChange={() => refresh().catch(() => setMessage('Could not reload media.'))}
          />
        ))}
      </div>
      <div className="studio-actions">
        <button className="button outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <button className="button outline" disabled={items.length < 50} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
function MediaCard({ asset, onChange }: { asset: Asset; onChange: () => void }) {
  const [alt, setAlt] = useState(asset.altText);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function action(name: 'save' | 'remove' | 'restore') {
    if (name === 'remove' && !window.confirm('Remove this unused file?')) return;
    setBusy(true);
    setMessage('');
    try {
      const url = '/api/v1/admin/media/' + asset.id;
      const r =
        name === 'save'
          ? await mutate(url, 'PATCH', { altText: alt })
          : name === 'remove'
            ? await mutate(url, 'DELETE')
            : await mutate(url + '/restore', 'POST');
      if (r.status === 409) {
        setMessage('This file is referenced by content history and cannot be removed.');
        return;
      }
      if (!r.ok) throw Error();
      onChange();
      setMessage(
        name === 'save'
          ? 'Description saved. Republish content to change its published alt text.'
          : name === 'remove'
            ? 'Removed.'
            : 'Restored.',
      );
    } catch {
      setMessage('Could not update the file.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="studio-card media-card">
      {!asset.deleted && asset.mimeType.startsWith('image/') ? (
        <div className="studio-media-preview">
          <Image
            src={'/api/v1/admin/media/' + asset.id}
            alt={asset.altText}
            fill
            sizes="(max-width:700px) 100vw, 350px"
            unoptimized
          />
        </div>
      ) : (
        <div className="media-placeholder">
          {asset.deleted
            ? 'Removed'
            : asset.mimeType === 'application/pdf'
              ? 'PDF'
              : asset.mimeType.startsWith('audio/')
                ? 'Audio'
                : 'Image'}
        </div>
      )}
      <strong>{asset.originalName}</strong>
      <small>
        {Math.ceil(asset.sizeBytes / 1024)} KB &middot; {asset.usageCount} revision reference
        {asset.usageCount === 1 ? '' : 's'}
      </small>
      <label>
        Description
        <input
          value={alt}
          maxLength={250}
          onChange={(e) => setAlt(e.target.value)}
          disabled={asset.deleted}
        />
      </label>
      <div className="studio-actions">
        {!asset.deleted ? (
          <>
            <button
              type="button"
              className="button outline"
              disabled={busy || !alt.trim() || alt === asset.altText}
              onClick={() => action('save')}
            >
              Save
            </button>
            <button
              type="button"
              className="button outline"
              disabled={busy || asset.usageCount > 0}
              onClick={() => action('remove')}
            >
              Remove
            </button>
          </>
        ) : (
          <button type="button" className="button outline" disabled={busy} onClick={() => action('restore')}>
            Restore
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="studio-message">
          {message}
        </p>
      )}
    </article>
  );
}

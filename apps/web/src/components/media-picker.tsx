'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
type Asset = { id: string; originalName: string; mimeType: string; altText: string; deleted: boolean };
export function MediaPicker({
  type,
  onSelect,
  disabled = false,
  label = 'Choose from library',
}: {
  type: 'image' | 'pdf' | 'audio';
  onSelect: (asset: Asset) => void;
  disabled?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<Asset[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!open) return;
    fetch('/api/v1/admin/media?page=' + page, { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setItems((await r.json()) as Asset[]);
      })
      .catch(() => setMessage('Could not load the media library.'));
  }, [open, page]);
  const visible = items.filter(
    (a) =>
      !a.deleted &&
      (type === 'pdf'
        ? a.mimeType === 'application/pdf'
        : a.mimeType.startsWith(type === 'image' ? 'image/' : 'audio/')),
  );
  return (
    <div className="media-picker">
      <button type="button" className="button outline" disabled={disabled} onClick={() => setOpen(!open)}>
        {open ? 'Close library' : label}
      </button>
      {open && (
        <div className="media-picker-panel">
          <p className="studio-muted">Select a private file to add to this draft.</p>
          {visible.length ? (
            <div className="media-picker-grid">
              {visible.map((asset) => (
                <button
                  type="button"
                  key={asset.id}
                  onClick={() => {
                    onSelect(asset);
                    setOpen(false);
                  }}
                >
                  {asset.mimeType.startsWith('image/') ? (
                    <span className="media-picker-image">
                      <Image
                        src={'/api/v1/admin/media/' + asset.id}
                        alt={asset.altText}
                        fill
                        sizes="150px"
                        unoptimized
                      />
                    </span>
                  ) : (
                    <span className="media-picker-pdf">
                      {asset.mimeType.startsWith('audio/') ? 'Audio' : 'PDF'}
                    </span>
                  )}
                  <span>{asset.originalName}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="studio-muted">{message || 'No matching files on this page.'}</p>
          )}
          <div className="studio-actions">
            <button
              type="button"
              className="text-link"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="text-link"
              disabled={items.length < 50}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';
import { useState } from 'react';
import { mutate } from '@/lib/studio-api';
type Revision = { id: string; version: number; createdAt: string; published: boolean };
export function RevisionHistory({
  kind,
  id = 'singleton',
  version,
  disabled,
}: {
  kind: string;
  id?: string;
  version: number;
  disabled: boolean;
}) {
  const [items, setItems] = useState<Revision[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/api/v1/admin/revisions/${kind}/${id}`;
  async function load() {
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch(base, { cache: 'no-store' });
      if (!r.ok) throw Error();
      setItems((await r.json()) as Revision[]);
    } catch {
      setMessage('Could not load revision history.');
    } finally {
      setBusy(false);
    }
  }
  async function restore(revision: Revision) {
    if (!window.confirm('Create a new draft from this revision? The published content will not change.'))
      return;
    setBusy(true);
    setMessage('');
    try {
      const r = await mutate(base + '/restore', 'POST', { revisionId: revision.id, version });
      if (!r.ok) {
        setMessage(
          r.status === 409
            ? 'This draft changed elsewhere. Reload to continue.'
            : 'This revision cannot be restored with the current content format.',
        );
        return;
      }
      window.location.reload();
    } catch {
      setMessage('Could not restore the revision.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="studio-history">
      <div className="studio-section-heading">
        <h2>Revision history</h2>
        <button
          type="button"
          className="text-link"
          disabled={disabled || busy}
          onClick={() => (items ? setItems(null) : load())}
        >
          {items ? 'Hide history' : 'View history'}
        </button>
      </div>
      {disabled && <p className="studio-muted">Save or discard changes before restoring a revision.</p>}
      {items && (
        <div>
          {items.map((r) => (
            <div className="history-row" key={r.id}>
              <span>
                Version {r.version}
                {r.published ? ' - Published' : ''}
                <small>{new Date(r.createdAt).toLocaleString()}</small>
              </span>
              <button
                type="button"
                className="text-link"
                disabled={busy || disabled || r.version === version}
                onClick={() => restore(r)}
              >
                Restore as draft
              </button>
            </div>
          ))}
        </div>
      )}
      {message && (
        <p role="status" className="studio-message">
          {message}
        </p>
      )}
    </section>
  );
}

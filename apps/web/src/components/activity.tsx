'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
type Event = {
  id: string;
  action: string;
  entryId: string | null;
  entryTitle: string | null;
  targetKind: string | null;
  targetId: string | null;
  createdAt: string;
};
export function Activity() {
  const router = useRouter();
  const [items, setItems] = useState<Event[]>([]);
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState('');
  useEffect(() => {
    fetch('/api/v1/admin/audit?page=' + page, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw Error();
        setItems((await r.json()) as Event[]);
      })
      .catch(() => setMessage('Could not load activity.'));
  }, [page, router]);
  return (
    <div className="studio-wrap">
      <header className="studio-top">
        <div>
          <h1>
            Activity<span>.</span>
          </h1>
          <p className="studio-muted">Recent content and media changes.</p>
        </div>
      </header>
      <div className="studio-card">
        {items.length ? (
          items.map((event) => (
            <div className="history-row" key={event.id}>
              <span>
                {event.action.toLowerCase().replaceAll('_', ' ')}
                {event.entryTitle
                  ? ' · ' + event.entryTitle
                  : event.targetKind
                    ? ' / ' + event.targetKind.toLowerCase()
                    : ''}
                <small>{new Date(event.createdAt).toLocaleString()}</small>
              </span>
            </div>
          ))
        ) : (
          <p className="studio-muted">{message || 'No activity on this page.'}</p>
        )}
      </div>
      <div className="studio-actions activity-pages">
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

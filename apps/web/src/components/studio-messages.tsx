'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mutate } from '@/lib/studio-api';

type Message = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  message: string;
  createdAt: string;
  read: boolean;
  archived: boolean;
};
type Page = { items: Message[]; hasMore: boolean; unread: number };

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export function StudioMessages() {
  const router = useRouter();
  const [box, setBox] = useState<'inbox' | 'archived'>('inbox');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const [version, setVersion] = useState(0); // bumped after each change to reload the list

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/admin/messages?box=${box}&page=${page}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw new Error();
        const d = (await r.json()) as Page;
        if (live) {
          setData(d);
          setError('');
        }
      })
      .catch(() => live && setError('Could not load messages. Try again.'));
    return () => {
      live = false;
    };
  }, [box, page, version, router]);

  async function act(id: string, action: 'read' | 'unread' | 'archive' | 'unarchive' | 'delete') {
    if (action === 'delete' && !window.confirm('Delete this message for good?')) return;
    setBusy(id);
    try {
      const r = await mutate(`/api/v1/admin/messages/${id}/${action}`, 'POST');
      if (!r.ok) throw new Error();
      setVersion((v) => v + 1);
      window.dispatchEvent(new Event('studio:messages'));
    } catch {
      setError('That did not work. Try again.');
    } finally {
      setBusy('');
    }
  }

  const reply = (m: Message) =>
    `mailto:${m.email}?subject=${encodeURIComponent('Re: your message on my portfolio')}`;

  return (
    <div className="studio-wrap">
      <header className="studio-top">
        <div>
          <h1>Messages</h1>
          <p className="studio-muted">
            Sent through the contact form on your site. Reply goes straight to the sender&rsquo;s email.
          </p>
        </div>
      </header>
      <div className="studio-toolbar">
        <div className="studio-seg" role="group" aria-label="Folder">
          <button
            type="button"
            aria-pressed={box === 'inbox'}
            onClick={() => {
              setBox('inbox');
              setPage(0);
            }}
          >
            Inbox{data && data.unread > 0 ? ` (${data.unread} new)` : ''}
          </button>
          <button
            type="button"
            aria-pressed={box === 'archived'}
            onClick={() => {
              setBox('archived');
              setPage(0);
            }}
          >
            Archived
          </button>
        </div>
      </div>
      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && (
        <p className="studio-muted" role="status">
          Loading…
        </p>
      )}
      {data && !data.items.length && (
        <p className="studio-empty">
          {box === 'inbox'
            ? 'No messages yet. When someone uses the contact form, it shows up here.'
            : 'Nothing archived.'}
        </p>
      )}
      {data && !!data.items.length && (
        <div className="studio-messages">
          {data.items.map((m) => (
            <article key={m.id} className={'studio-msg' + (m.read ? '' : ' unread')}>
              <header>
                <h2>
                  {m.name}
                  {m.company && (
                    <span className="studio-muted" style={{ fontWeight: 400 }}>
                      {' '}
                      · {m.company}
                    </span>
                  )}{' '}
                  <a href={reply(m)}>{m.email}</a>
                </h2>
                <time dateTime={m.createdAt}>
                  {when(m.createdAt)}
                  {!m.read && ' · New'}
                </time>
              </header>
              <p>{m.message}</p>
              <div className="studio-actions">
                <a
                  className="button primary"
                  href={reply(m)}
                  onClick={() => {
                    if (!m.read) void act(m.id, 'read');
                  }}
                >
                  Reply by email
                </a>
                {m.read ? (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy === m.id}
                    onClick={() => act(m.id, 'unread')}
                  >
                    Mark unread
                  </button>
                ) : (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy === m.id}
                    onClick={() => act(m.id, 'read')}
                  >
                    Mark read
                  </button>
                )}
                {m.archived ? (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy === m.id}
                    onClick={() => act(m.id, 'unarchive')}
                  >
                    Move to inbox
                  </button>
                ) : (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy === m.id}
                    onClick={() => act(m.id, 'archive')}
                  >
                    Archive
                  </button>
                )}
                <button
                  type="button"
                  className="text-link"
                  style={{ color: 'var(--danger)' }}
                  disabled={busy === m.id}
                  onClick={() => act(m.id, 'delete')}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {data && (page > 0 || data.hasMore) && (
        <div className="studio-toolbar" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="button outline"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Newer
          </button>
          <button
            type="button"
            className="button outline"
            disabled={!data.hasMore}
            onClick={() => setPage((p) => p + 1)}
          >
            Older
          </button>
        </div>
      )}
    </div>
  );
}

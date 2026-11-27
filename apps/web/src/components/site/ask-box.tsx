'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Copy } from './icons';

/** Copies one answer to the clipboard. */
function CopyAnswer({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="pf-ask-copy"
      aria-label={done ? 'Copied' : 'Copy answer'}
      title={done ? 'Copied' : 'Copy answer'}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          })
          .catch(() => {});
      }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

type Answer = {
  answered: boolean;
  answer: string;
  sources: { kind: string; slug: string; label: string }[];
  followUps?: string[];
};

const openAsk = () => window.dispatchEvent(new Event('pf:ask'));

const sourceHref = (s: Answer['sources'][number]) =>
  s.kind === 'project' && s.slug
    ? '/projects/' + s.slug
    : s.kind === 'about' || s.kind === 'education'
      ? '/#about'
      : '/#' + s.kind;

/** Nav entry point for the flagship "Ask AI" feature. */
export function AskButton() {
  return (
    <button type="button" className="pf-ask-btn" onClick={openAsk}>
      <span aria-hidden="true">✦</span>
      <span className="pf-ask-btn-label">Ask AI</span>
    </button>
  );
}

/** Visitor Q&A grounded in published portfolio content, in a dialog available on every page. */
export function AskDialog({ suggestions, name }: { suggestions: string[]; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{ q: string; a: Answer }[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState('');
  const thread = useRef<HTMLDivElement>(null);
  // Keep the newest question and answer in view.
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: 'smooth' });
  }, [history.length, busy]);

  const open = useCallback(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    setTimeout(() => input.current?.focus(), 60);
  }, []);
  useEffect(() => {
    window.addEventListener('pf:ask', open);
    return () => window.removeEventListener('pf:ask', open);
  }, [open]);

  async function ask(text: string) {
    const q = text.trim();
    if (q.length < 3 || busy) return;
    setBusy(true);
    setError('');
    setPending(q);
    setQuestion('');
    try {
      const r = await fetch('/api/v1/public/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          history: history.slice(-3).map((h) => ({ q: h.q, a: h.a.answer })),
        }),
      });
      if (r.status === 429)
        setError('That is a lot of questions. Please try again in a few minutes, or just email.');
      else if (!r.ok) setError('The assistant is unavailable right now. Email works every time.');
      else {
        const a = (await r.json()) as Answer;
        setHistory((h) => [...h, { q, a }]);
      }
    } catch {
      setError('Could not reach the assistant. Check your connection.');
    } finally {
      setBusy(false);
      setPending('');
    }
  }

  return (
    <dialog
      ref={dialog}
      className="pf-ask-dialog"
      aria-labelledby="pf-ask-title"
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
    >
      <div className="pf-ask-panel">
        <header className="pf-ask-head">
          <div>
            <p className="pf-label">
              <span>✦</span>Ask AI
            </p>
            <h2 id="pf-ask-title">Ask anything about {name.split(' ')[0]}&rsquo;s work</h2>
            <p>
              Answers come only from this site, with links to the source. If it doesn&rsquo;t know, it says
              so.
            </p>
          </div>
          <div className="pf-ask-head-actions">
            {!!history.length && !busy && (
              <button
                type="button"
                className="pf-ask-reset"
                onClick={() => {
                  setHistory([]);
                  setError('');
                  input.current?.focus();
                }}
              >
                New chat
              </button>
            )}
            <button
              type="button"
              className="pf-summary-close"
              onClick={() => dialog.current?.close()}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </header>

        <div className="pf-ask-thread" ref={thread} aria-live="polite" data-lenis-prevent>
          {!history.length && !busy && (
            <div className="pf-ask-suggestions">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => void ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {history.map(({ q, a }, i) => (
            <div className="pf-ask-answer" data-answered={a.answered} key={i}>
              <p className="pf-ask-q">{q}</p>
              <div className="pf-ask-a">
                <p>{a.answer}</p>
                <CopyAnswer text={a.answer} />
              </div>
              {!!a.sources.length && (
                <p className="pf-ask-sources">
                  <span>Sources</span>
                  {a.sources.map((s) => (
                    <Link
                      key={s.kind + s.slug + s.label}
                      href={sourceHref(s)}
                      onClick={() => dialog.current?.close()}
                    >
                      {s.label}
                    </Link>
                  ))}
                </p>
              )}
              {i === history.length - 1 && !busy && !!a.followUps?.length && (
                <div className="pf-ask-followups" aria-label="Suggested follow-up questions">
                  {a.followUps.map((f) => (
                    <button key={f} type="button" onClick={() => void ask(f)}>
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="pf-ask-answer">
              <p className="pf-ask-q">{pending}</p>
              <p className="pf-ask-thinking">
                <i />
                <i />
                <i /> Reading the portfolio…
              </p>
            </div>
          )}
          {error && <p className="pf-ask-error">{error}</p>}
        </div>

        <form
          className="pf-ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
        >
          <label className="pf-sr" htmlFor="pf-ask-input">
            Your question
          </label>
          <input
            id="pf-ask-input"
            ref={input}
            value={question}
            maxLength={300}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              history.length ? 'Ask a follow-up…' : `e.g. ${suggestions[0] ?? 'What has ' + name + ' built?'}`
            }
            autoComplete="off"
          />
          <button
            type="submit"
            className="pf-btn pf-btn-primary"
            disabled={busy || question.trim().length < 3}
          >
            {busy ? 'Thinking…' : 'Ask'}
          </button>
        </form>
      </div>
    </dialog>
  );
}

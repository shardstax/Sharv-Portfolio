'use client';

import { useCallback, useEffect, useState } from 'react';
import { mutate } from '@/lib/studio-api';
import type { Blueprint } from '@/lib/types';
import { BlueprintDiagram } from '@/components/site/blueprint-diagram';

type View = {
  enabled: boolean;
  repository: string | null;
  draft: Blueprint | null;
  draftCommit: string | null;
  draftModel: string | null;
  draftGeneratedAt: string | null;
  published: Blueprint | null;
  publishedCommit: string | null;
  publishedAt: string | null;
  status: 'IDLE' | 'RUNNING' | 'FAILED';
  error: string | null;
  checkedAt: string | null;
};

const when = (value: string | null) => (value ? new Date(value).toLocaleString() : '—');
const short = (commit: string | null) => (commit ? commit.slice(0, 7) : '—');

/** Studio controls for a project's AI blueprint: analyze the repo, review and edit the draft, then publish. */
export function BlueprintPanel({
  projectId,
  title,
  sourceUrl,
  dirty,
}: {
  projectId: string;
  title: string;
  sourceUrl: string | null;
  dirty: boolean;
}) {
  const base = `/api/v1/admin/projects/${projectId}/blueprint`;
  const [view, setView] = useState<View | null>(null);
  const [edit, setEdit] = useState<Blueprint | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const apply = useCallback((next: View) => {
    setView(next);
    setEdit(next.draft);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(base, { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(apply)
      .catch((e) => {
        if (!controller.signal.aborted) setMessage(e === 404 ? '' : 'Could not load the blueprint.');
      });
    return () => controller.abort();
  }, [base, apply]);

  async function run(action: 'analyze' | 'publish' | 'unpublish' | 'discard' | 'save') {
    if (
      action === 'unpublish' &&
      !window.confirm('Remove the published diagram? The site falls back to a stack-derived diagram.')
    )
      return;
    setBusy(action);
    setMessage(
      action === 'analyze'
        ? 'Reading the repository and drafting the blueprint. This usually takes 30–90 seconds…'
        : '',
    );
    try {
      const r =
        action === 'save'
          ? await mutate(base, 'PUT', { blueprint: edit })
          : await mutate(action === 'analyze' ? `${base}/analyze` : `${base}/${action}`, 'POST');
      if (!r.ok) {
        let reason = '';
        try {
          reason = ((await r.json()) as { message?: string }).message ?? '';
        } catch {
          /* no body */
        }
        setMessage(
          reason ||
            (
              {
                409: 'Another analysis is running, or there is nothing to publish.',
                429: 'Rate limit reached. Try again later.',
                503: 'AI is not configured on the API (OPENAI_API_KEY).',
              } as Record<number, string>
            )[r.status] ||
            'That did not work. Check the API logs.',
        );
        const refreshed = await fetch(base, { cache: 'no-store' });
        if (refreshed.ok) apply(await refreshed.json());
        return;
      }
      apply((await r.json()) as View);
      setMessage(
        {
          analyze: 'Draft ready. Review it below, then publish.',
          publish: 'Published. The public site now shows this blueprint.',
          unpublish: 'Unpublished.',
          discard: 'Draft reset to the published version.',
          save: 'Edits saved to the draft.',
        }[action],
      );
    } catch {
      setMessage('Could not reach the API.');
    } finally {
      setBusy(null);
    }
  }

  const changed = !!view?.draft && JSON.stringify(view.draft) !== JSON.stringify(view.published);
  const edited = !!edit && JSON.stringify(edit) !== JSON.stringify(view?.draft);
  const isGithub = !!sourceUrl && /^https:\/\/(www\.)?github\.com\/[^/]+\/[^/]+/.test(sourceUrl);

  const setDecision = (i: number, key: 'question' | 'answer' | 'tradeoff', value: string) =>
    edit &&
    setEdit({ ...edit, decisions: edit.decisions.map((d, n) => (n === i ? { ...d, [key]: value } : d)) });
  const setStep = (i: number, value: string) =>
    edit &&
    setEdit({
      ...edit,
      flow: { ...edit.flow, steps: edit.flow.steps.map((s, n) => (n === i ? { ...s, detail: value } : s)) },
    });

  return (
    <section className="studio-card studio-blueprint" aria-labelledby="blueprint-title">
      <div className="studio-section-heading">
        <div>
          <p className="eyebrow">AI · repository blueprint</p>
          <h2 id="blueprint-title">Architecture diagram &amp; decisions</h2>
        </div>
        <span className={'studio-blueprint-status' + (view?.published ? ' is-live' : '')}>
          {view?.status === 'RUNNING' || busy === 'analyze'
            ? 'Analyzing…'
            : view?.published
              ? changed
                ? 'Live · draft has changes'
                : 'Live'
              : view?.draft
                ? 'Draft, not published'
                : 'Not generated'}
        </span>
      </div>
      <p className="studio-muted">
        Reads the project&rsquo;s GitHub repository, picks the files that explain it, and drafts the diagram,
        main flow and design decisions shown on the public site. Metrics are kept only when their exact
        numbers appear in the cited file. Nothing is public until you publish.
      </p>

      {!view?.enabled && view && (
        <p className="studio-error">The API has no OPENAI_API_KEY, so analysis is unavailable.</p>
      )}
      {!isGithub && (
        <p className="studio-muted">
          Add a public github.com URL as this project&rsquo;s source and save it to enable analysis.
        </p>
      )}
      {dirty && (
        <p className="studio-muted">
          Save the project first: analysis uses the saved source URL and description.
        </p>
      )}

      <dl className="studio-blueprint-meta">
        <div>
          <dt>Draft</dt>
          <dd>
            {short(view?.draftCommit ?? null)} · {when(view?.draftGeneratedAt ?? null)}
            {view?.draftModel ? ` · ${view.draftModel}` : ''}
          </dd>
        </div>
        <div>
          <dt>Published</dt>
          <dd>
            {short(view?.publishedCommit ?? null)} · {when(view?.publishedAt ?? null)}
          </dd>
        </div>
        <div>
          <dt>Last repo check</dt>
          <dd>{when(view?.checkedAt ?? null)}</dd>
        </div>
      </dl>
      {view?.status === 'FAILED' && view.error && (
        <p className="studio-error" role="alert">
          Last analysis failed: {view.error}
        </p>
      )}

      <div className="studio-actions">
        <button
          type="button"
          className="button primary"
          disabled={!!busy || !view?.enabled || !isGithub || dirty}
          onClick={() => run('analyze')}
        >
          {busy === 'analyze' ? 'Analyzing…' : view?.draft ? 'Re-analyze repository' : 'Analyze repository'}
        </button>
        <button
          type="button"
          className="button outline"
          disabled={!!busy || !view?.draft || !changed || edited}
          onClick={() => run('publish')}
        >
          Publish blueprint
        </button>
        {view?.published && changed && (
          <button type="button" className="button outline" disabled={!!busy} onClick={() => run('discard')}>
            Discard draft
          </button>
        )}
        {view?.published && (
          <button type="button" className="text-link" disabled={!!busy} onClick={() => run('unpublish')}>
            Unpublish
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="studio-message">
          {message}
        </p>
      )}

      {edit && view?.draft && (
        <div className="studio-blueprint-review">
          <p className="eyebrow">Draft preview</p>
          <div className="pf pf-embed">
            <BlueprintDiagram
              resolved={{
                blueprint: view.draft,
                source: 'repository',
                commit: view.draftCommit,
                repository: view.repository,
              }}
              title={title}
              interactive
            />
          </div>

          <label>
            Headline
            <textarea
              rows={2}
              maxLength={240}
              value={edit.headline}
              onChange={(e) => setEdit({ ...edit, headline: e.target.value })}
            />
          </label>
          <label>
            Flow name
            <input
              maxLength={60}
              value={edit.flow.name}
              onChange={(e) => setEdit({ ...edit, flow: { ...edit.flow, name: e.target.value } })}
            />
          </label>

          <fieldset>
            <legend>Flow steps</legend>
            {edit.flow.steps.map((step, i) => (
              <label key={i}>
                <code>{step.label}</code>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={step.detail}
                  onChange={(e) => setStep(i, e.target.value)}
                />
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Design decisions</legend>
            {edit.decisions.map((d, i) => (
              <div className="studio-case-section" key={i}>
                <label>
                  Question
                  <input
                    maxLength={120}
                    value={d.question}
                    onChange={(e) => setDecision(i, 'question', e.target.value)}
                  />
                </label>
                <label>
                  Answer
                  <textarea
                    rows={3}
                    maxLength={360}
                    value={d.answer}
                    onChange={(e) => setDecision(i, 'answer', e.target.value)}
                  />
                </label>
                <label>
                  Trade-off
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={d.tradeoff}
                    onChange={(e) => setDecision(i, 'tradeoff', e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setEdit({ ...edit, decisions: edit.decisions.filter((_, n) => n !== i) })}
                >
                  Remove decision
                </button>
              </div>
            ))}
          </fieldset>

          {!!edit.metrics.length && (
            <fieldset>
              <legend>Verified metrics</legend>
              {edit.metrics.map((m, i) => (
                <p key={i} className="studio-blueprint-metric">
                  <strong>{m.value}</strong> {m.label} <small>{m.path}</small>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setEdit({ ...edit, metrics: edit.metrics.filter((_, n) => n !== i) })}
                  >
                    Remove
                  </button>
                </p>
              ))}
            </fieldset>
          )}

          <div className="studio-actions">
            <button
              type="button"
              className="button primary"
              disabled={!!busy || !edited}
              onClick={() => run('save')}
            >
              Save edits
            </button>
            {edited && (
              <button type="button" className="text-link" onClick={() => setEdit(view.draft)}>
                Undo edits
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

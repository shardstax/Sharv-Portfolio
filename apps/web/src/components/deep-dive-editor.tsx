'use client';

import { useState } from 'react';
import { mutate } from '@/lib/studio-api';
import type { DeepDive } from '@/lib/types';

const blank: DeepDive = { problem: null, constraints: [], design: null, tradeoffs: [], results: [] };

/** Removes empty lines and rows before saving; an empty deep-dive is stored as nothing. */
export function cleanDeepDive(d?: DeepDive | null): DeepDive | null {
  if (!d) return null;
  const lines = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);
  const out: DeepDive = {
    problem: d.problem?.trim() || null,
    constraints: lines(d.constraints ?? []),
    design: d.design?.trim() || null,
    tradeoffs: (d.tradeoffs ?? [])
      .map((t) => ({ decision: t.decision.trim(), why: t.why.trim(), cost: t.cost?.trim() || null }))
      .filter((t) => t.decision || t.why),
    results: lines(d.results ?? []),
  };
  return out.problem || out.constraints.length || out.design || out.tradeoffs.length || out.results.length
    ? out
    : null;
}

const filled = (d: DeepDive) => !!cleanDeepDive(d);

/** Studio fields for the case-study deep-dive: problem → constraints → design → trade-offs → results. */
export function DeepDiveEditor({
  value,
  onChange,
  projectId,
  disabled,
  error,
}: {
  value?: DeepDive | null;
  onChange: (value: DeepDive | null) => void;
  projectId: string | null;
  disabled?: boolean;
  error?: string;
}) {
  const d = value ?? blank;
  const set = (patch: Partial<DeepDive>) => onChange({ ...d, ...patch });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function draft() {
    if (!projectId) return;
    if (
      filled(d) &&
      !window.confirm('Replace the current deep-dive with an AI draft? You can still edit it before saving.')
    )
      return;
    setBusy(true);
    setNote('');
    try {
      const r = await mutate(`/api/v1/admin/projects/${projectId}/deep-dive/draft`, 'POST');
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        setNote(body.message || 'Could not draft right now. Try again.');
        return;
      }
      onChange(body as DeepDive);
      setNote('Draft filled in from your case study. Check every line, then save the draft.');
    } catch {
      setNote('Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="studio-fieldset" disabled={disabled}>
      <legend>
        Architecture deep-dive <small>(optional, shown first on the case study)</small>
      </legend>
      <p className="studio-muted">
        Explain the build like you would to an engineer: what was the problem, what limited you, what you
        designed, what you traded off, and what came out of it.
      </p>
      <div className="studio-actions">
        <button
          type="button"
          className="button outline"
          onClick={draft}
          disabled={busy || !projectId}
          title={projectId ? '' : 'Save the project first'}
        >
          {busy ? 'Drafting…' : 'Draft with AI from this case study'}
        </button>
        {filled(d) && (
          <button type="button" className="text-link" onClick={() => onChange(null)}>
            Clear deep-dive
          </button>
        )}
      </div>
      {note && (
        <p className="studio-message" role="status">
          {note}
        </p>
      )}
      <label>
        1. Problem
        <textarea
          rows={3}
          maxLength={1500}
          value={d.problem ?? ''}
          onChange={(e) => set({ problem: e.target.value })}
          placeholder="What needed solving, and for whom?"
        />
      </label>
      <label>
        2. Constraints <small>one per line, up to 8</small>
        <textarea
          rows={3}
          value={d.constraints.join('\n')}
          onChange={(e) => set({ constraints: e.target.value.split('\n').slice(0, 8) })}
          placeholder={'No double bookings under concurrent requests\nPayments must survive a broker outage'}
        />
      </label>
      <label>
        3. Design
        <textarea
          rows={5}
          maxLength={3000}
          value={d.design ?? ''}
          onChange={(e) => set({ design: e.target.value })}
          placeholder="The architecture, and how a request flows through it."
        />
      </label>
      <div className="studio-subsection">
        <div className="studio-section-heading">
          <h3>4. Trade-offs</h3>
          <button
            type="button"
            className="text-link"
            disabled={d.tradeoffs.length >= 8}
            onClick={() => set({ tradeoffs: [...d.tradeoffs, { decision: '', why: '', cost: null }] })}
          >
            Add trade-off +
          </button>
        </div>
        {!d.tradeoffs.length && <p className="studio-muted">No trade-offs yet.</p>}
        {d.tradeoffs.map((t, i) => {
          const update = (patch: Partial<DeepDive['tradeoffs'][number]>) =>
            set({ tradeoffs: d.tradeoffs.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
          return (
            <div className="studio-row-card" key={i}>
              <label>
                Decision
                <input
                  maxLength={160}
                  value={t.decision}
                  onChange={(e) => update({ decision: e.target.value })}
                  placeholder="Optimistic locking instead of a distributed lock"
                />
              </label>
              <label>
                Why
                <textarea
                  rows={2}
                  maxLength={600}
                  value={t.why}
                  onChange={(e) => update({ why: e.target.value })}
                />
              </label>
              <label>
                Cost <small>(optional)</small>
                <input
                  maxLength={400}
                  value={t.cost ?? ''}
                  onChange={(e) => update({ cost: e.target.value || null })}
                  placeholder="Retries under heavy contention"
                />
              </label>
              <button
                type="button"
                className="text-link"
                onClick={() => set({ tradeoffs: d.tradeoffs.filter((_, n) => n !== i) })}
              >
                Remove trade-off
              </button>
            </div>
          );
        })}
      </div>
      <label>
        5. Results <small>one per line, up to 8; only real outcomes</small>
        <textarea
          rows={3}
          value={d.results.join('\n')}
          onChange={(e) => set({ results: e.target.value.split('\n').slice(0, 8) })}
          placeholder={'Zero double bookings in load tests\nCheckout p95 under 300 ms'}
        />
      </label>
      {error && <p className="studio-error">{error}</p>}
    </fieldset>
  );
}

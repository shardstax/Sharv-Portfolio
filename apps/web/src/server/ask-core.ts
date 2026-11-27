/* Pure helpers for the public "Ask" endpoint (no I/O). Unit-tested in tests/backend-core.test.mjs. */

export const PER_VISITOR = 6;
export const WINDOW_MS = 10 * 60 * 1000;

export type AskState = { visitors: Map<string, number[]>; day: string; used: number };
export const newAskState = (): AskState => ({ visitors: new Map(), day: '', used: 0 });

/**
 * Sliding window per visitor plus a global daily budget, so a public endpoint cannot run up the bill.
 * Returns a reason when the question must be refused, otherwise records it and returns null.
 */
export function allowQuestion(
  state: AskState,
  visitor: string,
  now: number,
  dailyLimit: number,
): string | null {
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== state.day) {
    state.day = today;
    state.used = 0;
  }
  if (state.used >= dailyLimit) return 'Daily question limit reached. Please email instead.';
  const hits = (state.visitors.get(visitor) ?? []).filter((t) => now - t <= WINDOW_MS);
  if (hits.length >= PER_VISITOR) {
    state.visitors.set(visitor, hits);
    return 'Too many questions. Try again in a few minutes.';
  }
  hits.push(now);
  state.visitors.set(visitor, hits);
  state.used++;
  if (state.visitors.size > 5000)
    for (const [key, value] of state.visitors)
      if (!value.length || now - value[value.length - 1] > WINDOW_MS) state.visitors.delete(key);
  return null;
}

/** Keeps answers short and sources honest: unknown project slugs are dropped, unanswered questions carry no sources. */
export function cleanAnswer(raw: Record<string, unknown>, slugs: Set<string>) {
  let text = String(raw.answer ?? '').trim();
  if (text.length > 900) text = text.slice(0, 899).trim() + '…';
  const answered = raw.answered === true && !!text;
  const sources: { kind: string; slug: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const s of Array.isArray(raw.sources) ? raw.sources : []) {
    const kind = String(s?.kind ?? ''),
      label = String(s?.label ?? '').trim();
    let slug = String(s?.slug ?? '');
    if (!label || label.length > 80) continue;
    if (kind === 'project' && !slugs.has(slug)) continue;
    if (kind !== 'project') slug = '';
    if (!seen.has(kind + slug + label) && sources.length < 4) {
      seen.add(kind + slug + label);
      sources.push({ kind, slug, label });
    }
  }
  const followUps: string[] = [];
  for (const f of Array.isArray(raw.followUps) ? raw.followUps : []) {
    const q = String(f ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (
      q.length >= 8 &&
      q.length <= 90 &&
      !followUps.some((x) => x.toLowerCase() === q.toLowerCase()) &&
      followUps.length < 3
    )
      followUps.push(q);
  }
  return {
    answered,
    answer: text || "I couldn't find that in the portfolio. Email is the best way to ask directly.",
    sources: answered ? sources : [],
    followUps,
  };
}

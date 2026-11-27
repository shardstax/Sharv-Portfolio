import type { DeepDive } from '@/lib/types';
import { Check } from './icons';

const paragraphs = (text: string | null) =>
  (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export const hasDeepDive = (d?: DeepDive | null): d is DeepDive =>
  !!d &&
  (!!d.problem?.trim() ||
    !!d.constraints?.length ||
    !!d.design?.trim() ||
    !!d.tradeoffs?.length ||
    !!d.results?.length);

/** Architecture deep-dive on a case study: problem → constraints → design → trade-offs → results. */
export function DeepDiveChapter({ dive, hasDiagram }: { dive: DeepDive; hasDiagram: boolean }) {
  const steps: { key: string; title: string; body: React.ReactNode }[] = [];
  if (dive.problem?.trim())
    steps.push({
      key: 'problem',
      title: 'Problem',
      body: paragraphs(dive.problem).map((p, i) => <p key={i}>{p}</p>),
    });
  if (dive.constraints?.length)
    steps.push({
      key: 'constraints',
      title: 'Constraints',
      body: (
        <ul className="pf-dive-constraints">
          {dive.constraints.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      ),
    });
  if (dive.design?.trim())
    steps.push({
      key: 'design',
      title: 'Design',
      body: (
        <>
          {paragraphs(dive.design).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {hasDiagram && (
            <a className="pf-dive-diagram-link" href="#case-diagram">
              See the architecture diagram ↑
            </a>
          )}
        </>
      ),
    });
  if (dive.tradeoffs?.length)
    steps.push({
      key: 'tradeoffs',
      title: 'Trade-offs',
      body: (
        <div className="pf-dive-tradeoffs">
          {dive.tradeoffs.map((t) => (
            <article className="pf-dive-tradeoff" key={t.decision}>
              <h4>{t.decision}</h4>
              <p>{t.why}</p>
              {t.cost && (
                <p className="pf-dive-cost">
                  <span>Cost</span>
                  {t.cost}
                </p>
              )}
            </article>
          ))}
        </div>
      ),
    });
  if (dive.results?.length)
    steps.push({
      key: 'results',
      title: 'Results',
      body: (
        <ul className="pf-dive-results">
          {dive.results.map((r) => (
            <li key={r}>
              <Check size={15} />
              {r}
            </li>
          ))}
        </ul>
      ),
    });

  return (
    <section id="deep-dive" className="pf-chapter pf-dive" data-reveal>
      <p className="pf-chapter-index" aria-hidden="true">
        Architecture
      </p>
      <h2>Architecture deep-dive</h2>
      <ol className="pf-dive-steps">
        {steps.map((step, i) => (
          <li className="pf-dive-step" key={step.key} data-step={step.key}>
            <span className="pf-dive-n" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="pf-dive-body">
              <h3>{step.title}</h3>
              {step.body}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

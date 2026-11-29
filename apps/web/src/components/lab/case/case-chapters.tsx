import Image from 'next/image';
import type { CaseStudy } from './lab-case';

const pad = (value: number) => String(value).padStart(2, '0');
const paragraphs = (body: string) => body.split(/\n\s*\n/).filter(Boolean);

function Chapter({ index, title, children }: { index: string; title: string; children: React.ReactNode }) {
  return (
    <section className="lab-case-chapter" data-reveal-group>
      <header className="lab-case-chapter-head">
        <span className="lab-label" data-reveal>
          {index}
        </span>
        <h2 className="lab-section-title" data-reveal="line">
          <span className="lab-reveal-line">{title}</span>
        </h2>
      </header>
      {children}
    </section>
  );
}

function CodeLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  if (!href) return null;
  return (
    <a className="lab-case-code" href={href} target="_blank" rel="noreferrer">
      {children} <span aria-hidden="true">↗</span>
    </a>
  );
}

/** Every chapter the project has to tell, each appearing only when there is something to say. */
export function CaseChapters({ story }: { story: CaseStudy }) {
  let chapter = 0;
  const next = () => pad(++chapter);
  return (
    <>
      {!!story.metrics.length && (
        <ul className="lab-case-metrics" aria-label="Measured results" data-reveal-group>
          {story.metrics.map((metric) => (
            <li key={metric.label} data-reveal>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </li>
          ))}
        </ul>
      )}
      {!!story.work.story.length && (
        <Chapter index={next()} title="The story">
          <dl className="lab-case-story">
            {story.work.story.map((block, i) => (
              <div key={i} data-reveal>
                <dt>{block.label}</dt>
                <dd>{block.text}</dd>
              </div>
            ))}
          </dl>
        </Chapter>
      )}
      {!!story.steps.length && (
        <Chapter index={next()} title="How it works">
          <ol className="lab-case-steps" data-case-track>
            {story.steps.map((step, i) => (
              <li key={i} data-reveal>
                <span className="lab-case-step-n">{pad(i + 1)}</span>
                <div>
                  <p className="lab-case-step-title">{step.label}</p>
                  {step.detail && <p>{step.detail}</p>}
                  <CodeLink href={step.href}>See it in code</CodeLink>
                </div>
              </li>
            ))}
          </ol>
        </Chapter>
      )}
      {!!story.decisions.length && (
        <Chapter index={next()} title="Design decisions">
          <div className="lab-case-decisions">
            {story.decisions.map((decision) => (
              <article className="lab-panel" key={decision.question} data-reveal>
                <h3>{decision.question}</h3>
                <p>{decision.answer}</p>
                {decision.tradeoff && (
                  <p className="lab-case-tradeoff">
                    <span>Trade-off</span>
                    {decision.tradeoff}
                  </p>
                )}
                <CodeLink href={decision.href}>See it in code</CodeLink>
              </article>
            ))}
          </div>
        </Chapter>
      )}
      {story.sections.map((section, i) => (
        <Chapter key={i} index={next()} title={section.heading}>
          <div className="lab-case-prose">
            {paragraphs(section.body).map((paragraph, p) => (
              <p key={p} data-reveal>
                {paragraph}
              </p>
            ))}
          </div>
        </Chapter>
      ))}
      {!!story.gallery.length && (
        <Chapter index={next()} title="Gallery">
          <div className="lab-case-gallery">
            {story.gallery.map((frame) => (
              <figure key={frame.id} className="lab-panel" data-reveal>
                <Image
                  src={`/api/v1/public/media/${frame.id}`}
                  alt={frame.alt}
                  width={1200}
                  height={800}
                  sizes="(max-width: 860px) 100vw, 50vw"
                  unoptimized
                />
                <figcaption>{frame.alt}</figcaption>
              </figure>
            ))}
          </div>
        </Chapter>
      )}
    </>
  );
}

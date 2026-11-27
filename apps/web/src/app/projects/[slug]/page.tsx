import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicPortfolioData } from '@/lib/content';
import { codeLink, resolveBlueprint } from '@/lib/blueprint';
import { SiteShell, ProjectVisual, media } from '@/components/site/chrome';
import { CaseToc } from '@/components/site/interactive';
import { DeepDiveChapter, hasDeepDive } from '@/components/site/deep-dive';
import { JsonLd, projectSchema, siteOrigin } from '@/components/site/structured-data';
import { ArrowLeft, ArrowRight, GitHub, ArrowUpRight } from '@/components/site/icons';

type ProjectRouteProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ProjectRouteProps) {
  const { slug } = await params;
  const data = await getPublicPortfolioData();
  if (!data) return {};
  const project = data.projects.find((item) => item.slug === slug);
  if (!project) return {};

  const cover = project.coverMediaId;
  const canonical = data.config.canonicalOrigin ? '/projects/' + project.slug : undefined;
  return {
    title: project.title,
    description: project.summary,
    openGraph: {
      type: 'article',
      title: project.title,
      description: project.summary,
      ...(canonical && cover
        ? { images: [{ url: media(cover), alt: project.coverAlt || project.title }] }
        : {}),
    },
    twitter: {
      card: cover ? ('summary_large_image' as const) : ('summary' as const),
      title: project.title,
      description: project.summary,
    },
    ...(canonical ? { alternates: { canonical } } : {}),
  };
}

export default async function Project({ params }: ProjectRouteProps) {
  const { slug } = await params;
  const data = await getPublicPortfolioData();
  if (!data) notFound();

  const projects = data.projects;
  const index = projects.findIndex((item) => item.slug === slug);
  const project = projects[index];
  if (!project) notFound();

  const resolved = resolveBlueprint(project, data.blueprints[project.slug]);
  const fromRepo = resolved.source === 'repository';
  const { blueprint } = resolved;
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : null;
  const dive = hasDeepDive(project.deepDive) ? project.deepDive : null;
  const chapters = [
    ...(dive ? [{ id: 'deep-dive', heading: 'Architecture deep-dive' }] : []),
    ...(fromRepo ? [{ id: 'how-it-works', heading: 'How it works' }] : []),
    ...(fromRepo && blueprint.decisions.length ? [{ id: 'decisions', heading: 'Design decisions' }] : []),
    ...project.sections.map((section, i) => ({ id: 'section-' + (i + 1), heading: section.heading })),
  ];
  const origin = await siteOrigin(data);
  const nodeLabel = new Map(blueprint.nodes.map((node) => [node.id, node.label]));

  return (
    <SiteShell data={data}>
      <JsonLd data={projectSchema(data, project, origin)} />
      <main className="pf-shell pf-page pf-case" id="main-content">
        <Link href="/projects" className="pf-back pf-rise">
          <ArrowLeft size={15} /> All projects
        </Link>

        <header className="pf-case-head">
          <div className="pf-case-intro">
            <p className="pf-label pf-rise" style={{ '--d': 1 } as React.CSSProperties}>
              <span>{String(index + 1).padStart(2, '0')}</span>Case study
            </p>
            <h1 className="pf-rise" style={{ '--d': 2 } as React.CSSProperties}>
              {project.title}
            </h1>
            <p className="pf-case-summary pf-rise" style={{ '--d': 3 } as React.CSSProperties}>
              {project.summary}
            </p>
            {fromRepo && blueprint.headline && (
              <p className="pf-case-headline pf-rise" style={{ '--d': 3 } as React.CSSProperties}>
                {blueprint.headline}
              </p>
            )}
            <div className="pf-case-actions pf-rise" style={{ '--d': 4 } as React.CSSProperties}>
              {project.liveUrl && (
                <a className="pf-btn pf-btn-primary" href={project.liveUrl} target="_blank" rel="noreferrer">
                  Live demo <ArrowUpRight size={14} />
                </a>
              )}
              {project.sourceUrl && (
                <a
                  className={project.liveUrl ? 'pf-btn' : 'pf-btn pf-btn-primary'}
                  href={project.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <GitHub size={16} /> View source <ArrowUpRight size={14} />
                </a>
              )}
              {next && (
                <Link className="pf-btn" href={'/projects/' + next.slug}>
                  Next project <ArrowRight size={15} />
                </Link>
              )}
            </div>
          </div>
          <div
            id="case-diagram"
            className="pf-case-visual pf-rise"
            style={{ '--d': 3 } as React.CSSProperties}
          >
            <ProjectVisual project={project} resolved={resolved} priority interactive />
          </div>
        </header>

        <dl className="pf-case-meta pf-rise" style={{ '--d': 5 } as React.CSSProperties}>
          <div>
            <dt>Stack</dt>
            <dd>
              <ul className="pf-tags">
                {(fromRepo && blueprint.stack.length ? blueprint.stack : project.tags).map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            </dd>
          </div>
          {project.sourceUrl && (
            <div>
              <dt>Repository</dt>
              <dd>
                <a className="pf-link" href={project.sourceUrl} target="_blank" rel="noreferrer">
                  {project.sourceUrl.replace(/^https?:\/\/(www\.)?/, '')} <ArrowUpRight size={13} />
                </a>
                {fromRepo && resolved.commit && (
                  <span className="pf-case-commit">
                    diagram from commit{' '}
                    <a
                      href={`${resolved.repository}/tree/${resolved.commit}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {resolved.commit.slice(0, 7)}
                    </a>
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>

        {fromRepo && !!blueprint.metrics.length && (
          <ul className="pf-metrics" aria-label="Measured results">
            {blueprint.metrics.map((metric) => {
              const href = codeLink(resolved, metric.path);
              return (
                <li key={metric.label} data-reveal>
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                  {href && (
                    <a href={href} target="_blank" rel="noreferrer">
                      source: {metric.path} <ArrowUpRight size={11} />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="pf-case-body">
          <aside className="pf-case-aside">
            <CaseToc sections={chapters} />
          </aside>
          <div className="pf-case-chapters">
            {dive && <DeepDiveChapter dive={dive} hasDiagram />}
            {fromRepo && (
              <section id="how-it-works" className="pf-chapter" data-reveal>
                <p className="pf-chapter-index" aria-hidden="true">
                  Flow
                </p>
                <h2>
                  How it works: {blueprint.flow.name.charAt(0).toLowerCase() + blueprint.flow.name.slice(1)}
                </h2>
                <ol className="pf-steps">
                  {blueprint.flow.steps.map((stepItem, i) => {
                    const href = codeLink(resolved, stepItem.path);
                    return (
                      <li key={i}>
                        <span className="pf-step-n">{i + 1}</span>
                        <div>
                          <p className="pf-step-title">
                            <code>{stepItem.label}</code>
                            {nodeLabel.get(stepItem.node) && <span>{nodeLabel.get(stepItem.node)}</span>}
                          </p>
                          {stepItem.detail && <p>{stepItem.detail}</p>}
                          {href && (
                            <a className="pf-step-code" href={href} target="_blank" rel="noreferrer">
                              {stepItem.path} <ArrowUpRight size={11} />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
            {fromRepo && !!blueprint.decisions.length && (
              <section id="decisions" className="pf-chapter" data-reveal>
                <p className="pf-chapter-index" aria-hidden="true">
                  Trade-offs
                </p>
                <h2>Design decisions</h2>
                <div className="pf-decisions">
                  {blueprint.decisions.map((decision) => {
                    const href = codeLink(resolved, decision.path);
                    return (
                      <article className="pf-decision pf-spot" key={decision.question}>
                        <h3>{decision.question}</h3>
                        <p>{decision.answer}</p>
                        {decision.tradeoff && (
                          <p className="pf-decision-cost">
                            <span>Trade-off</span>
                            {decision.tradeoff}
                          </p>
                        )}
                        {href && (
                          <a className="pf-step-code" href={href} target="_blank" rel="noreferrer">
                            See it in code: {decision.path.split('/').pop()} <ArrowUpRight size={11} />
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
            {project.sections.map((section, i) => (
              <section id={'section-' + (i + 1)} className="pf-chapter" key={i} data-reveal>
                <p className="pf-chapter-index" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <h2>{section.heading}</h2>
                {section.body
                  .split(/\n\s*\n/)
                  .filter(Boolean)
                  .map((paragraph, p) => (
                    <p key={p}>{paragraph}</p>
                  ))}
              </section>
            ))}
          </div>
        </div>

        {!!project.gallery?.length && (
          <section className="pf-gallery" aria-label="Gallery">
            <p className="pf-label">Gallery</p>
            <div>
              {project.gallery.map((frame) => (
                <figure key={frame.id} data-reveal>
                  <Image
                    src={media(frame.id)}
                    alt={frame.alt}
                    width={1200}
                    height={800}
                    sizes="(max-width: 860px) 100vw, 560px"
                    unoptimized
                  />
                  <figcaption>{frame.alt}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {next && (
          <Link className="pf-next pf-spot" href={'/projects/' + next.slug} data-reveal>
            <span className="pf-label">Next project</span>
            <span className="pf-next-title">
              {next.title} <ArrowRight size={28} />
            </span>
            <span className="pf-next-summary">{next.summary}</span>
          </Link>
        )}
      </main>
    </SiteShell>
  );
}

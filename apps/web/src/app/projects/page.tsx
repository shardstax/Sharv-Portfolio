import Link from 'next/link';
import { getPublicPortfolioData } from '@/lib/content';
import { SiteShell, ProjectCard } from '@/components/site/chrome';
import { copyNode, copyText } from '@/lib/site-copy';
import { ArrowLeft } from '@/components/site/icons';
import { ProjectFilter } from '@/components/site/project-filter';

export async function generateMetadata() {
  const data = await getPublicPortfolioData();
  return {
    title: 'Projects',
    ...(data?.config.canonicalOrigin ? { alternates: { canonical: '/projects' } } : {}),
  };
}

export default async function Projects({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : (v ?? '')).slice(0, 60);
  const data = await getPublicPortfolioData();
  const projects = data?.projects ?? [];
  return (
    <SiteShell data={data}>
      <main className="pf-shell pf-page" id="main-content">
        <Link href="/" className="pf-back pf-rise">
          <ArrowLeft size={15} /> Home
        </Link>
        <header className="pf-page-head pf-rise" style={{ '--d': 1 } as React.CSSProperties}>
          <p className="pf-label">Projects · {projects.length}</p>
          <h1>{copyNode(data?.config.copy, 'projectsTitle')}</h1>
          <p>{copyText(data?.config.copy, 'projectsIntro')}</p>
        </header>
        {data && projects.length ? (
          <ProjectFilter
            initialTag={one(params.tech)}
            initialQuery={one(params.q)}
            items={projects.map((p) => ({
              tags: p.tags,
              text: [p.title, p.summary, ...p.tags, ...(p.highlights ?? [])].join(' ').toLowerCase(),
            }))}
          >
            {projects.map((project, i) => (
              <ProjectCard key={project.slug} project={project} index={i} data={data} priority={i === 0} />
            ))}
          </ProjectFilter>
        ) : (
          <p className="pf-muted">No projects have been published yet.</p>
        )}
      </main>
    </SiteShell>
  );
}

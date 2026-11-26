import Link from 'next/link';
import {getPublicPortfolioData} from '@/lib/content';
import {SiteShell, ProjectCard} from '@/components/site/chrome';
import {copyNode, copyText} from '@/lib/site-copy';
import {ArrowLeft} from '@/components/site/icons';

export async function generateMetadata() {
  const data = await getPublicPortfolioData();
  return {title: 'Projects', ...(data?.config.canonicalOrigin ? {alternates: {canonical: '/projects'}} : {})};
}

export default async function Projects() {
  const data = await getPublicPortfolioData();
  const projects = data?.projects ?? [];
  return (
    <SiteShell data={data}>
      <main className="pf-shell pf-page" id="main-content">
        <Link href="/" className="pf-back pf-rise"><ArrowLeft size={15} /> Home</Link>
        <header className="pf-page-head pf-rise" style={{'--d': 1} as React.CSSProperties}>
          <p className="pf-label">Projects · {projects.length}</p>
          <h1>{copyNode(data?.config.copy, 'projectsTitle')}</h1>
          <p>{copyText(data?.config.copy, 'projectsIntro')}</p>
        </header>
        {data && projects.length
          ? <div className="pf-showcase is-static"><div className="pf-pair pf-pair-grid">{projects.map((project, i) => <ProjectCard key={project.slug} project={project} index={i} data={data} priority={i === 0} />)}</div></div>
          : <p className="pf-muted">No projects have been published yet.</p>}
      </main>
    </SiteShell>
  );
}

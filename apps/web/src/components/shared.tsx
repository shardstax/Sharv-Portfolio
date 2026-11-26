import Image from 'next/image';
import Link from 'next/link';
import type { ProjectSummary } from '@/lib/types';
import { InventoryArtwork, RadarArtwork } from './project-visuals';

export function Heading({ label, title, description }: { label: string; title: React.ReactNode; description?: string }) {
  return (
    <div className="section-heading">
      <div><p className="eyebrow">{label}</p><h2>{title}</h2></div>
      {description && <p className="section-description">{description}</p>}
    </div>
  );
}

export function ProjectArt({ kind, mediaId, alt }: { kind: ProjectSummary['art']; mediaId?: string | null; alt?: string | null }) {
  if (mediaId) {
    return (
      <div className="project-art uploaded-art">
        <Image src={'/api/v1/public/media/' + mediaId} alt={alt || 'Project image'} fill sizes="(max-width: 750px) 100vw, 680px" unoptimized />
      </div>
    );
  }
  return <div className="project-art portfolio-project-art">{kind === 'stay' ? <InventoryArtwork /> : <RadarArtwork />}</div>;
}

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const href = '/projects/' + project.slug;
  return (
    <article className="project-card">
      <Link href={href} className="project-art-link" aria-label={'View ' + project.title + ' case study'}>
        <ProjectArt kind={project.art} mediaId={project.coverMediaId} alt={project.coverAlt} />
      </Link>
      <div className="project-copy">
        <h3><Link href={href}>{project.title}</Link></h3>
        <p>{project.summary}</p>
        <div className="chips">{project.tags.slice(0, 4).map(tag => <span className="chip" key={tag}>{tag}</span>)}</div>
        <Link href={href} className="text-link" aria-label={'Explore case study: ' + project.title}>Explore case study <span aria-hidden="true">↗</span></Link>
      </div>
    </article>
  );
}

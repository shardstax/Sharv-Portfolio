import Image from 'next/image';
import Link from 'next/link';
import type { PortfolioData, ProjectDetail } from '@/lib/types';
import { monogram, navigation } from '@/lib/navigation';
import { resolveBlueprint, type ResolvedBlueprint } from '@/lib/blueprint';
import { QuietMotion } from '@/components/quiet-motion';
import { SiteNav } from './site-nav';
import { SiteMotion } from './site-motion';
import { Preloader } from './preloader';
import { SmoothScroll } from './smooth-scroll';
import { BlueprintDiagram } from './blueprint-diagram';
import { CommandPalette, type PaletteItem } from './command-palette';
import { SummaryView, type SummaryData } from './summary-view';
import { AskDialog } from './ask-box';
import { Analytics } from './analytics';
import { askEnabled } from '@/server/services/ai';
import { ArrowRight, ArrowUpRight, Check, GitHub, SocialIcon } from './icons';

export const media = (id: string) => '/api/v1/public/media/' + id;
/** Stable address of the published resume; add ?download=1 to save it instead of opening it. */
export const RESUME = '/resume';

/** Navigation items for the public site. The relationship map now lives inside Skills. */
function siteNavigation(data: PortfolioData | null): [string, string][] {
  return navigation(data).filter(([, target]) => target !== 'constellation');
}

const isCurrentRole = (period: string) => /present|current|now/i.test(period);

/** What a visitor skims on a card: your own highlights from Studio, else the ones drafted from the repository. */
function projectHighlights(project: ProjectDetail, resolved: ResolvedBlueprint): string[] {
  if (project.highlights?.length) return project.highlights.slice(0, 3);
  if (resolved.source === 'repository') return (resolved.blueprint.highlights ?? []).slice(0, 3);
  return [];
}

function summaryData(data: PortfolioData): SummaryData {
  const current = data.experience[0];
  const featured = data.projects.filter((p) => p.featured !== false).slice(0, 2);
  const edu = data.education[0];
  return {
    name: data.profile.name,
    role: data.profile.role,
    location: data.profile.location,
    intro: data.profile.intro,
    current: current
      ? `${current.title} at ${current.organization}${isCurrentRole(current.period) ? '' : ` (${current.period})`}`
      : null,
    stack: [...new Set(data.skills.flatMap((c) => c.skills.slice(0, 3)))].slice(0, 9),
    projects: (featured.length ? featured : data.projects.slice(0, 2)).map((p) => ({
      title: p.title,
      summary: p.summary,
      href: '/projects/' + p.slug,
      point: projectHighlights(p, resolveBlueprint(p, data.blueprints[p.slug]))[0] ?? null,
    })),
    education: edu ? `${edu.credential}, ${edu.institution}` : null,
    email: data.contact.email,
    resumeUrl: data.profile.resumeMediaId ? RESUME + '?download=1' : null,
    socials: data.contact.socials,
  };
}

/** Starter questions built from the actual content, so they always have answers. */
function askSuggestions(data: PortfolioData) {
  const first = data.profile.name.split(' ')[0];
  const lead = data.projects.find((p) => p.featured !== false) ?? data.projects[0];
  const infra = data.projects.flatMap((p) => p.tags).find((t) => /kafka|redis|postgres|fastapi/i.test(t));
  const role = data.experience[0];
  return [
    lead && `What problem does ${lead.title} solve, and how?`,
    infra && `What has ${first} built with ${infra}?`,
    role && `What does ${first} do at ${role.organization}?`,
    `What kind of role is ${first} a good fit for?`,
  ].filter(Boolean) as string[];
}

function paletteItems(data: PortfolioData): PaletteItem[] {
  const sections = siteNavigation(data).map(([label, target]) => ({
    group: 'Sections',
    label,
    href: target.startsWith('/') ? target : '/#' + target,
  }));
  const projects = data.projects.map((p) => ({
    group: 'Projects',
    label: p.title,
    hint: p.summary,
    href: '/projects/' + p.slug,
  }));
  const links: PaletteItem[] = [
    ...data.contact.socials.map((s) => ({
      group: 'Links',
      label: s.label,
      hint: s.url.replace(/^https?:\/\/(www\.)?/, ''),
      href: s.url,
      external: true,
    })),
    ...data.projects
      .filter((p) => p.sourceUrl)
      .map((p) => ({
        group: 'Links',
        label: `${p.title} source`,
        hint: 'GitHub',
        href: p.sourceUrl!,
        external: true,
      })),
  ];
  const actions: PaletteItem[] = [
    { group: 'Actions', label: '30-second view', hint: 'One-card summary for recruiters', action: 'summary' },
    { group: 'Actions', label: 'Copy email address', hint: data.contact.email, action: 'copy-email' },
    {
      group: 'Actions',
      label: 'Ask about my work',
      hint: 'Questions answered from this site',
      action: 'ask',
    },
    { group: 'Actions', label: 'Toggle light / dark theme', action: 'theme' },
    ...(data.profile.resumeMediaId
      ? [{ group: 'Actions', label: 'Open resume', hint: 'PDF', href: RESUME, external: true }]
      : []),
  ];
  return [...actions, ...projects, ...sections, ...links];
}

export function SiteShell({
  data,
  children,
  className,
}: {
  data: PortfolioData | null;
  children: React.ReactNode;
  className?: string;
}) {
  const name = data?.profile.name ?? 'Portfolio';
  const resume = data?.profile.resumeMediaId ? RESUME : null;
  return (
    <div className={'pf ' + (className ?? '')}>
      <div className="pf-backdrop" aria-hidden="true" />
      <SiteNav
        items={siteNavigation(data)}
        initials={data ? monogram(name) : 'P'}
        resumeUrl={resume}
        ask={!!data && askEnabled()}
      />
      {data && <Preloader initials={monogram(name)} />}
      <SiteMotion />
      <SmoothScroll />
      {data && <Analytics />}
      {data && <CommandPalette items={paletteItems(data)} email={data.contact.email} />}
      {data && <SummaryView data={summaryData(data)} />}
      {data && askEnabled() && <AskDialog suggestions={askSuggestions(data)} name={name} />}
      {children}
      <footer className="pf-shell pf-footer">
        <div className="pf-footer-row">
          <Link href="/" className="pf-logo" aria-label={name + ' home'}>
            <span className="pf-logo-mark">{data ? monogram(name) : 'P'}</span>
          </Link>
          <p>
            © {new Date().getFullYear()} {name}
          </p>
          <a className="pf-to-top" href="#top">
            Back to top ↑
          </a>
          <div className="pf-footer-links">
            {data?.contact.socials.map((social) => (
              <a
                key={social.label + social.url}
                href={social.url}
                target="_blank"
                rel="noreferrer"
                aria-label={social.label}
              >
                <SocialIcon label={social.label} size={17} />
              </a>
            ))}
            <QuietMotion />
          </div>
        </div>
      </footer>
    </div>
  );
}

export function ProjectVisual({
  project,
  resolved,
  priority,
  interactive,
}: {
  project: ProjectDetail;
  resolved: ResolvedBlueprint;
  priority?: boolean;
  interactive?: boolean;
}) {
  if (project.coverMediaId && !interactive) {
    return (
      <div className="pf-viz pf-viz-image">
        <Image
          src={media(project.coverMediaId)}
          alt={project.coverAlt || project.title}
          fill
          sizes="(max-width: 860px) 100vw, 560px"
          unoptimized
          priority={priority}
        />
      </div>
    );
  }
  return <BlueprintDiagram resolved={resolved} title={project.title} interactive={interactive} />;
}

export function ProjectCard({
  project,
  index,
  data,
  priority,
}: {
  project: ProjectDetail;
  index: number;
  data: PortfolioData;
  priority?: boolean;
}) {
  const href = '/projects/' + project.slug;
  const resolved = resolveBlueprint(project, data.blueprints[project.slug]);
  const highlights = projectHighlights(project, resolved);
  const metrics = resolved.source === 'repository' ? resolved.blueprint.metrics : [];
  const metric = metrics.find((m) => /after|improv|reduc|faster|p9\d/i.test(m.label)) ?? metrics[0];
  return (
    <article className="pf-project pf-spot" data-reveal style={{ '--d': index % 2 } as React.CSSProperties}>
      <Link
        href={href}
        className="pf-project-visual"
        aria-label={'Open the ' + project.title + ' case study'}
        tabIndex={-1}
      >
        <ProjectVisual project={project} resolved={resolved} priority={priority} />
      </Link>
      <div className="pf-project-body">
        <p className="pf-project-index">
          <span>{String(index + 1).padStart(2, '0')}</span>
          {project.tags.slice(0, 3).join(' · ')}
        </p>
        <h3>
          <Link href={href}>{project.title}</Link>
        </h3>
        <p className="pf-project-summary">{project.summary}</p>
        {!!highlights.length && (
          <ul className="pf-highlights" aria-label="Highlights">
            {highlights.map((item) => (
              <li key={item}>
                <Check size={14} />
                {item}
              </li>
            ))}
          </ul>
        )}
        {metric && (
          <p className="pf-project-metric">
            <strong>{metric.value}</strong> {metric.label}
          </p>
        )}
        <div className="pf-project-actions">
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noreferrer"
              className="pf-btn pf-btn-primary pf-btn-sm"
            >
              Live demo <ArrowUpRight size={14} />
            </a>
          )}
          <Link href={href} className={project.liveUrl ? 'pf-link' : 'pf-btn pf-btn-sm'}>
            Case study <ArrowRight size={15} />
          </Link>
          {project.sourceUrl && (
            <a href={project.sourceUrl} target="_blank" rel="noreferrer" className="pf-link pf-link-muted">
              <GitHub size={15} /> Source <ArrowUpRight size={13} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

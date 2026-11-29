import Image from 'next/image';
import Link from 'next/link';
import { GitHubPulse } from '@/components/site/github-pulse';
import { LabDoor } from '@/components/site/lab-door';
import type { ReactNode } from 'react';
import { getPublishedLabSettings, getPublicPortfolioData } from '@/lib/content';
import { resolveBlueprint } from '@/lib/blueprint';
import { copyNode, copyText } from '@/lib/site-copy';
import { SiteShell, ProjectCard, media, RESUME } from '@/components/site/chrome';
import { HeroTrace } from '@/components/site/hero-trace';
import { ProjectShowcase } from '@/components/site/project-showcase';
import { CopyEmail, SkillsExplorer } from '@/components/site/interactive';
import { RoleDetails } from '@/components/site/role-details';
import { SummaryButton } from '@/components/site/summary-button';
import { ResumeButton } from '@/components/site/resume-button';
import { ContactForm } from '@/components/site/contact-form';
import { JsonLd, homeSchema, siteOrigin } from '@/components/site/structured-data';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Mail,
  MapPin,
  SocialIcon,
} from '@/components/site/icons';

export async function generateMetadata() {
  const data = await getPublicPortfolioData();
  return data?.config.canonicalOrigin ? { alternates: { canonical: '/' } } : {};
}

function SectionHead({
  index,
  label,
  title,
  aside,
}: {
  index: number;
  label: string;
  title: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <header className="pf-section-head" data-reveal>
      <p className="pf-label">
        <span>{String(index).padStart(2, '0')}</span>
        {label}
      </p>
      <div className="pf-section-title">
        <h2>{title}</h2>
        {aside}
      </div>
    </header>
  );
}

const isCurrentRole = (period: string) => /present|current|now/i.test(period);

/** Letters rise one by one in the opening animation; the heading keeps its plain-text label for assistive tech. */
function splitName(name: string) {
  let index = 0;
  return name.split(/(\s+)/).map((word, w) =>
    /^\s+$/.test(word) ? (
      <span key={w} aria-hidden="true">
        {' '}
      </span>
    ) : (
      <span key={w} className="pf-word" aria-hidden="true">
        {[...word].map((ch) => (
          <span key={index} className="pf-char" style={{ '--c': index++ } as React.CSSProperties}>
            {ch}
          </span>
        ))}
      </span>
    ),
  );
}

/** Layered hero grid: fine and major lines, intersection dots, and a band that lights up around the cursor. */
function HeroGrid() {
  return (
    <div className="pf-hero-gridbg" aria-hidden="true">
      <div className="pf-grid-minor" />
      <div className="pf-grid-major" />
      <div className="pf-grid-glow" />
      <div className="pf-grid-sweep" />
    </div>
  );
}

export default async function Home() {
  const [data, lab] = await Promise.all([getPublicPortfolioData(), getPublishedLabSettings()]);
  if (!data) {
    return (
      <SiteShell data={null}>
        <main className="pf-shell pf-empty" id="main-content">
          <h1>Content unavailable</h1>
          <p>Portfolio content is being prepared. Please check back shortly.</p>
        </main>
      </SiteShell>
    );
  }

  const { profile, projects, experience, skills, education, contact, config, articles } = data;
  const featured = projects
    .filter((project) => project.featured !== false)
    .slice(0, config.featuredProjectsLimit ?? 4);
  const sectionConfig = new Map(config.sections?.map((section) => [section.key, section]));
  const enabled = (key: string) => sectionConfig.get(key)?.enabled ?? true;
  const label = (key: string, fallback: string) => sectionConfig.get(key)?.label || fallback;
  const order = (key: string, fallback: number) => sectionConfig.get(key)?.order ?? fallback;
  const resume = profile.resumeMediaId ? RESUME : null;
  const current = experience[0];
  const isCurrent = !!current && isCurrentRole(current.period);
  const firstEducation = education[0];
  const flows = (featured.length ? featured : projects).map((project) => ({
    slug: project.slug,
    title: project.title,
    resolved: resolveBlueprint(project, data.blueprints[project.slug]),
  }));

  // Which published projects used each skill (case-insensitive tag match).
  const usage: Record<string, string[]> = {};
  for (const project of projects)
    for (const tag of project.tags) (usage[tag.toLowerCase()] ??= []).push(project.title);

  const glance = [
    current && {
      label: isCurrent ? 'Currently' : 'Most recently',
      value: (
        <>
          {current.title} <span>at</span> {current.organization}
        </>
      ),
    },
    skills[0] && { label: 'Core stack', value: skills[0].skills.slice(0, 4).join(' · ') },
    firstEducation && {
      label: 'Education',
      value: (
        <>
          {firstEducation.credential.replace(/\s+in\s+.*/i, '')} <span>·</span> {firstEducation.institution}
        </>
      ),
    },
    profile.location && { label: 'Based in', value: profile.location },
  ].filter(Boolean) as { label: string; value: ReactNode }[];

  // Body sections, rendered in the order configured in the studio.
  const blocks: { key: string; order: number; numbered: boolean; render: (index: number) => ReactNode }[] =
    [];

  if (enabled('work') && featured.length)
    blocks.push({
      key: 'work',
      order: order('work', 10),
      numbered: true,
      render: (index) => (
        <section className="pf-section" id="work" key="work">
          <div className="pf-shell">
            <SectionHead
              index={index}
              label={label('work', 'Work')}
              title={copyNode(config.copy, 'workTitle')}
              aside={
                <Link href="/projects" className="pf-btn pf-btn-sm pf-view-all-top">
                  View all projects <ArrowRight size={15} />
                </Link>
              }
            />
            <p className="pf-section-note" data-reveal>
              <span aria-hidden="true">◆</span> Diagrams marked <strong>from repo</strong> are generated from
              each project&rsquo;s source code.
            </p>
            <div data-reveal>
              <GitHubPulse />
            </div>
            <ProjectShowcase>
              {featured.map((project, i) => (
                <ProjectCard key={project.slug} project={project} index={i} data={data} />
              ))}
            </ProjectShowcase>
            <Link href="/projects" className="pf-view-all" data-reveal>
              <span>
                <strong>View all projects</strong>
                {projects.length > featured.length
                  ? `${projects.length} projects, filter by technology`
                  : 'Browse and filter every project by technology'}
              </span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      ),
    });

  if (enabled('experience') && experience.length)
    blocks.push({
      key: 'experience',
      order: order('experience', 20),
      numbered: true,
      render: (index) => (
        <section className="pf-section" id="experience" key="experience">
          <div className="pf-shell">
            <SectionHead
              index={index}
              label={label('experience', 'Experience')}
              title={copyNode(config.copy, 'experienceTitle')}
              aside={
                resume ? (
                  <a href={resume} target="_blank" rel="noreferrer" className="pf-link pf-link-muted">
                    Full resume <ArrowUpRight size={14} />
                  </a>
                ) : null
              }
            />
            <ol className="pf-timeline">
              {experience.map((entry, i) => {
                const live = isCurrentRole(entry.period);
                return (
                  <li
                    className={'pf-role pf-spot' + (live ? ' is-current' : '')}
                    key={entry.organization + entry.period}
                    data-reveal
                    style={{ '--d': i } as React.CSSProperties}
                  >
                    <div className="pf-role-meta">
                      <p className="pf-role-period">
                        {live && <i className="pf-pulse" aria-hidden="true" />}
                        {entry.period}
                      </p>
                      {entry.location && (
                        <p className="pf-role-place">
                          <MapPin size={13} />
                          {entry.location}
                        </p>
                      )}
                    </div>
                    <div className="pf-role-body">
                      <h3>
                        {entry.title} <span>· {entry.organization}</span>
                      </h3>
                      {entry.summary && <p className="pf-role-summary">{entry.summary}</p>}
                      <RoleDetails achievements={entry.achievements} details={entry.details} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      ),
    });

  if (enabled('skills') && skills.length)
    blocks.push({
      key: 'skills',
      order: order('skills', 40),
      numbered: true,
      render: (index) => (
        <section className="pf-section" id="skills" key="skills">
          <div className="pf-shell">
            <SectionHead
              index={index}
              label={label('skills', 'Skills')}
              title={copyNode(config.copy, 'skillsTitle')}
            />
            <SkillsExplorer
              categories={skills.map(({ name, description, skills }) => ({ name, description, skills }))}
              usage={usage}
            />
          </div>
        </section>
      ),
    });

  if (enabled('about'))
    blocks.push({
      key: 'about',
      order: order('about', 50),
      numbered: true,
      render: (index) => (
        <section className="pf-section" id="about" key="about">
          <div className="pf-shell">
            <SectionHead
              index={index}
              label={label('about', 'About')}
              title={copyNode(config.copy, 'aboutTitle')}
            />
            <div className={'pf-about' + (profile.portraitMediaId ? ' has-portrait' : '')}>
              {profile.portraitMediaId && (
                <div className="pf-portrait" data-reveal>
                  <Image
                    src={media(profile.portraitMediaId)}
                    alt={profile.portraitAlt || 'Portrait of ' + profile.name}
                    fill
                    sizes="(max-width: 860px) 60vw, 280px"
                    unoptimized
                  />
                </div>
              )}
              <div className="pf-about-copy" data-reveal>
                {profile.about
                  .split(/\n\s*\n/)
                  .filter(Boolean)
                  .map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
              </div>
              {!!education.length && (
                <aside className="pf-about-side" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  <p className="pf-label">Education</p>
                  {education.map((entry) => (
                    <div className="pf-edu" key={entry.institution + entry.period}>
                      <h3>{entry.credential}</h3>
                      <p>{entry.institution}</p>
                      <p className="pf-edu-meta">
                        {entry.period}
                        {entry.location && <> · {entry.location}</>}
                      </p>
                    </div>
                  ))}
                </aside>
              )}
            </div>
          </div>
        </section>
      ),
    });

  if (enabled('journal') && articles?.length)
    blocks.push({
      key: 'journal',
      order: order('journal', 60),
      numbered: true,
      render: (index) => (
        <section className="pf-section" id="journal" key="journal">
          <div className="pf-shell">
            <SectionHead
              index={index}
              label={label('journal', 'Journal')}
              title={copyNode(config.copy, 'journalTitle')}
              aside={
                <Link href="/journal" className="pf-link pf-link-muted">
                  All notes <ArrowRight size={15} />
                </Link>
              }
            />
            <div className="pf-notes">
              {articles.slice(0, 3).map((article) => (
                <Link
                  className="pf-note pf-spot"
                  href={'/journal/' + article.slug}
                  key={article.slug}
                  data-reveal
                >
                  <p className="pf-label">{article.category}</p>
                  <h3>{article.title}</h3>
                  <p>{article.excerpt}</p>
                  <span className="pf-note-arrow" aria-hidden="true">
                    <ArrowUpRight size={16} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ),
    });

  if (enabled('contact'))
    blocks.push({
      key: 'contact',
      order: order('contact', 70),
      numbered: false,
      render: () => (
        <section className="pf-section pf-contact-section" id="contact" key="contact">
          <div className="pf-shell">
            <div
              className={'pf-contact pf-spot' + (config.contactForm !== false ? ' has-form' : '')}
              data-reveal
            >
              <div className="pf-contact-main">
                <p className="pf-label">
                  <i className="pf-pulse" aria-hidden="true" />
                  {label('contact', 'Contact')}
                </p>
                <h2>{copyNode(config.copy, 'contactTitle')}</h2>
                <p className="pf-contact-copy">{copyText(config.copy, 'contactText')}</p>
                <div className="pf-contact-actions">
                  <a
                    className={'pf-btn' + (config.contactForm !== false ? '' : ' pf-btn-primary')}
                    href={'mailto:' + contact.email}
                  >
                    <Mail size={16} /> Email me
                  </a>
                  {config.bookingUrl && (
                    <a className="pf-btn" href={config.bookingUrl} target="_blank" rel="noreferrer">
                      <Calendar size={16} /> Book a call
                    </a>
                  )}
                  {resume && <ResumeButton href={resume} />}
                  {contact.socials.map((social) => (
                    <a key={social.url} className="pf-btn" href={social.url} target="_blank" rel="noreferrer">
                      <SocialIcon label={social.label} /> {social.label}
                    </a>
                  ))}
                </div>
                <CopyEmail email={contact.email} className="pf-contact-email" />
              </div>
              {config.contactForm !== false && <ContactForm firstName={profile.name.split(' ')[0]} />}
            </div>
          </div>
        </section>
      ),
    });

  const origin = await siteOrigin(data);
  let number = 0;
  const ordered = blocks
    .sort((a, b) => a.order - b.order)
    .map((block) => block.render(block.numbered ? ++number : 0));

  return (
    <SiteShell data={data} className="pf-home">
      <JsonLd data={homeSchema(data, origin)} />
      <main id="main-content">
        <section className="pf-hero" id="top">
          <HeroGrid />
          <div className="pf-shell pf-hero-grid">
            <div className="pf-hero-copy">
              <p className="pf-hero-kicker pf-rise" style={{ '--d': 0 } as React.CSSProperties}>
                <span className="pf-chip-status">
                  {isCurrent && <i className="pf-pulse" aria-hidden="true" />}
                  {profile.role}
                </span>
                {profile.location && (
                  <span className="pf-hero-place">
                    <MapPin size={13} />
                    {profile.location}
                  </span>
                )}
              </p>
              <h1 className="pf-hero-name" aria-label={profile.name}>
                {splitName(profile.name)}
              </h1>
              <p className="pf-hero-tagline pf-rise" style={{ '--d': 2 } as React.CSSProperties}>
                {profile.tagline}
              </p>
              <p className="pf-hero-intro pf-rise" style={{ '--d': 3 } as React.CSSProperties}>
                {profile.intro}
              </p>
              <div className="pf-hero-actions pf-rise" style={{ '--d': 4 } as React.CSSProperties}>
                {enabled('work') && projects.length > 0 && (
                  <Link href={featured.length ? '#work' : '/projects'} className="pf-btn pf-btn-primary">
                    View my work <ArrowDown size={16} />
                  </Link>
                )}
                {resume && <ResumeButton href={resume} />}
                <SummaryButton />
                <span className="pf-hero-socials">
                  {contact.socials.map((social) => (
                    <a
                      key={social.url}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                      className="pf-icon-btn"
                    >
                      <SocialIcon label={social.label} size={17} />
                    </a>
                  ))}
                  <a
                    href={'mailto:' + contact.email}
                    aria-label={'Email ' + contact.email}
                    className="pf-icon-btn"
                  >
                    <Mail size={17} />
                  </a>
                </span>
              </div>
              {lab?.enabled && lab.mainSiteLink && (
                <div className="pf-rise" style={{ '--d': 5 } as React.CSSProperties}>
                  <LabDoor />
                </div>
              )}
            </div>
            {config.theme?.heroMotifEnabled !== false && flows.length > 0 && (
              <div className="pf-hero-visual pf-rise" style={{ '--d': 3 } as React.CSSProperties}>
                <HeroTrace flows={flows} />
              </div>
            )}
          </div>
          {!!glance.length && (
            <div className="pf-shell">
              <dl
                className="pf-glance pf-rise"
                style={{ '--d': 5, '--n': glance.length } as React.CSSProperties}
              >
                {glance.map((item) => (
                  <div key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
        {ordered}
      </main>
    </SiteShell>
  );
}

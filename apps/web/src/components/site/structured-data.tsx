import { headers } from 'next/headers';
import type { PortfolioData, ProjectDetail } from '@/lib/types';
import { RESUME, media } from './chrome';

/** The site's public origin: the canonical origin from Studio, else the address this request came in on. */
export async function siteOrigin(data: PortfolioData) {
  if (data.config.canonicalOrigin) return data.config.canonicalOrigin.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (/^(localhost|127\.)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** Search engines read this to show a richer result. "<" is escaped so the JSON can never close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

function personSchema(data: PortfolioData, origin: string) {
  const { profile, contact, experience, education, skills } = data;
  const current = experience.find((e) => /present|current|now/i.test(e.period));
  return {
    '@type': 'Person',
    '@id': origin + '/#person',
    name: profile.name,
    jobTitle: profile.role,
    description: profile.intro,
    url: origin + '/',
    ...(profile.portraitMediaId ? { image: origin + media(profile.portraitMediaId) } : {}),
    ...(profile.location ? { address: { '@type': 'PostalAddress', addressLocality: profile.location } } : {}),
    sameAs: contact.socials.map((s) => s.url),
    ...(current ? { worksFor: { '@type': 'Organization', name: current.organization } } : {}),
    ...(education.length
      ? { alumniOf: education.map((e) => ({ '@type': 'EducationalOrganization', name: e.institution })) }
      : {}),
    knowsAbout: [...new Set(skills.flatMap((c) => c.skills))].slice(0, 30),
  };
}

export function homeSchema(data: PortfolioData, origin: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      personSchema(data, origin),
      {
        '@type': 'WebSite',
        '@id': origin + '/#website',
        url: origin + '/',
        name: data.config.siteTitle || data.profile.name,
        description: data.config.siteDescription || data.profile.intro,
        publisher: { '@id': origin + '/#person' },
      },
      {
        '@type': 'ProfilePage',
        '@id': origin + '/#profile',
        url: origin + '/',
        name: data.config.siteTitle || data.profile.name,
        mainEntity: { '@id': origin + '/#person' },
        isPartOf: { '@id': origin + '/#website' },
        ...(data.profile.resumeMediaId ? { significantLink: [origin + RESUME] } : {}),
      },
      ...(data.projects.length
        ? [
            {
              '@type': 'ItemList',
              name: 'Projects',
              itemListElement: data.projects.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${origin}/projects/${p.slug}`,
                name: p.title,
              })),
            },
          ]
        : []),
    ],
  };
}

export function projectSchema(data: PortfolioData, project: ProjectDetail, origin: string) {
  const url = `${origin}/projects/${project.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': project.sourceUrl ? 'SoftwareSourceCode' : 'CreativeWork',
        '@id': url + '#project',
        name: project.title,
        description: project.summary,
        url,
        author: { '@type': 'Person', name: data.profile.name, url: origin + '/' },
        keywords: project.tags.join(', '),
        ...(project.sourceUrl
          ? { codeRepository: project.sourceUrl, programmingLanguage: project.tags.slice(0, 6) }
          : {}),
        ...(project.liveUrl ? { sameAs: project.liveUrl } : {}),
        ...(project.coverMediaId ? { image: origin + media(project.coverMediaId) } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
          { '@type': 'ListItem', position: 2, name: 'Projects', item: origin + '/projects' },
          { '@type': 'ListItem', position: 3, name: project.title, item: url },
        ],
      },
    ],
  };
}

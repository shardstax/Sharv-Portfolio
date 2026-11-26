import 'server-only';
import {cache} from 'react';
import type {PublicBlueprint, PortfolioData, ProjectDetail, ConstellationGraph, Profile, ExperienceEntry, SkillCategory, EducationEntry, SiteConfig, ArticleSummary, ArticleDetail} from './types';
import {migrate} from '@/server/db';
import {publishedProfile, publishedSiteConfig} from '@/server/services/content';
import {publishedProjects} from '@/server/services/projects';
import {allPublished} from '@/server/services/sections';
import {constellation, journalArticle, journalPage, sitemapData} from '@/server/services/misc';
import {publishedBlueprints} from '@/server/services/ai';

type PublishedProfile = Profile & {email: string; github: string | null; linkedin: string | null};
type JournalPage = {items: ArticleSummary[]; hasMore: boolean};
type Sections = {experience: ExperienceEntry[]; skills: SkillCategory[]; education: EducationEntry[]};

/** Reads straight from the database; any failure (e.g. a disabled section) yields null, as the HTTP reads did. */
async function read<T>(load: () => Promise<unknown>): Promise<T | null> {
  try {
    await migrate();
    return (await load()) as T;
  } catch {
    return null;
  }
}

/**
 * Settings → Project lineup decides order and homepage visibility. Projects missing from the lineup
 * (e.g. published later) follow in their default order and stay off the homepage.
 * Without a saved lineup, each project's own order and "featured" flag apply.
 */
function applyLineup(projects: ProjectDetail[], lineup?: {slug: string; featured: boolean}[]): ProjectDetail[] {
  if (!lineup?.length) return projects;
  const position = new Map(lineup.map((entry, index) => [entry.slug, index]));
  const featured = new Map(lineup.map(entry => [entry.slug, entry.featured]));
  return [...projects]
    .sort((a, b) => (position.get(a.slug) ?? Infinity) - (position.get(b.slug) ?? Infinity))
    .map(project => ({...project, featured: featured.get(project.slug) ?? false}));
}

/** Memoized per request: layout, page and metadata share one set of queries. */
export const getPublicPortfolioData = cache(async (): Promise<PortfolioData | null> => {
  const [published, projects, sections, config, articles, graph, blueprints] = await Promise.all([
    read<PublishedProfile>(publishedProfile), read<ProjectDetail[]>(publishedProjects), read<Sections>(allPublished),
    read<Omit<SiteConfig, 'journalEnabled'>>(publishedSiteConfig), read<JournalPage>(() => journalPage(0, 3)),
    read<ConstellationGraph>(constellation), read<PublicBlueprint[]>(publishedBlueprints),
  ]);
  if (!published || !config) return null;
  const {email, github, linkedin, socialLinks, ...profile} = published;
  return {
    profile,
    contact: {email, socials: [...(github ? [{label: 'GitHub', url: github}] : []), ...(linkedin ? [{label: 'LinkedIn', url: linkedin}] : []), ...(socialLinks ?? [])]},
    config: {...config, journalEnabled: !!articles?.items.length},
    articles: articles?.items ?? [],
    projects: applyLineup(projects ?? [], config.projectLineup),
    ...(sections ?? {experience: [], skills: [], education: []}),
    graph: graph ?? {nodes: [], edges: []},
    blueprints: Object.fromEntries((blueprints ?? []).map(b => [b.slug, b])),
  };
});

export async function getFeaturedProjects(): Promise<ProjectDetail[]> { return ((await getPublicPortfolioData())?.projects ?? []).filter(p => p.featured !== false); }
export async function getProjectBySlug(slug: string): Promise<ProjectDetail | undefined> { return (await getPublicPortfolioData())?.projects.find(p => p.slug === slug); }
export async function getConstellationGraph(): Promise<ConstellationGraph | null> { return (await getPublicPortfolioData())?.graph ?? null; }
export async function getArticleBySlug(slug: string): Promise<ArticleDetail | null> { return read<ArticleDetail>(() => journalArticle(slug)); }
export async function getJournalPage(page: number): Promise<JournalPage | null> { return read<JournalPage>(() => journalPage(page, 12)); }
export async function getSitemapData(): Promise<{projects: string[]; articles: string[]} | null> { return read(sitemapData); }

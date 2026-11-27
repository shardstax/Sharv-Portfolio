import type { MetadataRoute } from 'next';
import { getPublicPortfolioData, getSitemapData } from '@/lib/content';
import { siteOrigin } from '@/components/site/structured-data';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, routes] = await Promise.all([getPublicPortfolioData(), getSitemapData()]);
  if (!data || !routes) return [];
  const origin = await siteOrigin(data);
  const pages: { path: string; priority: number }[] = [
    { path: '/', priority: 1 },
    ...(routes.projects.length ? [{ path: '/projects', priority: 0.8 }] : []),
    ...routes.projects.map((slug) => ({ path: '/projects/' + slug, priority: 0.7 })),
    ...(routes.articles.length
      ? [
          { path: '/journal', priority: 0.5 },
          ...routes.articles.map((slug) => ({ path: '/journal/' + slug, priority: 0.4 })),
        ]
      : []),
  ];
  return pages.map(({ path, priority }) => ({
    url: new URL(path, origin).toString(),
    changeFrequency: 'monthly',
    priority,
  }));
}

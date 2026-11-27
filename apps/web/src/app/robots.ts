import type { MetadataRoute } from 'next';
import { getPublicPortfolioData } from '@/lib/content';
import { siteOrigin } from '@/components/site/structured-data';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const data = await getPublicPortfolioData();
  const origin = data ? await siteOrigin(data) : null;
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/studio', '/api/v1/admin', '/api/v1/auth'] },
    ...(origin ? { sitemap: new URL('/sitemap.xml', origin).toString() } : {}),
  };
}

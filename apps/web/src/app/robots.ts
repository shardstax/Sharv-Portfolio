import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { getPublicPortfolioData } from '@/lib/content';
import { siteOrigin } from '@/components/site/structured-data';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Read at request time, so the sitemap link uses the published site address.
  await connection();
  const data = await getPublicPortfolioData();
  const origin = data ? await siteOrigin(data) : null;
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/studio', '/api/v1/admin', '/api/v1/auth'] },
    ...(origin ? { sitemap: new URL('/sitemap.xml', origin).toString() } : {}),
  };
}

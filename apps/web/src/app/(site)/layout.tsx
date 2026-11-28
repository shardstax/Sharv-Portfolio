import type { Metadata } from 'next';
import { getPublicPortfolioData } from '@/lib/content';
import '../globals.css';
import '../portfolio.css';
import '../site.css';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPortfolioData();
  const config = data?.config;
  const origin = config?.canonicalOrigin;
  const siteName = data?.profile.name || 'Portfolio';
  const description =
    config?.siteDescription || data?.profile.intro || 'Software engineering projects and experience.';
  return {
    title: { default: config?.siteTitle || siteName, template: `%s | ${siteName}` },
    description,
    openGraph: { type: 'profile', title: config?.siteTitle || siteName, description, siteName },
    twitter: { card: 'summary', title: siteName, description },
    ...(origin ? { metadataBase: new URL(origin) } : {}),
  };
}

/** The main site and Studio: their styles, and the accent colour chosen in Studio. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const accent = (await getPublicPortfolioData())?.config.theme?.accent;
  return (
    <>
      {accent && /^#[0-9a-f]{3,8}$/i.test(accent) && <style>{`:root{--accent:${accent}}`}</style>}
      {children}
    </>
  );
}

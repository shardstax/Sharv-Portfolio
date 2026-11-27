import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { connection } from 'next/server';
import { headers } from 'next/headers';
import { getPublicPortfolioData } from '@/lib/content';
import './globals.css';
import './portfolio.css';
import './site.css';
import { themeScript } from '@/components/site/theme-toggle';

const sans = Geist({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const viewport: Viewport = { colorScheme: 'dark light' };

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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const data = await getPublicPortfolioData();
  const color = data?.config.theme?.accent;
  const style = color ? ({ '--accent': color } as React.CSSProperties) : undefined;
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      style={style}
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

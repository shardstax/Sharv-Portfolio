import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SatelliteReveal } from '@/components/satellite-reveal';
import { getPublicPortfolioData } from '@/lib/content';

export const metadata = {
  title: 'Satellite Reveal',
  robots: { index: false, follow: false },
};

export default async function SatelliteRevealPage() {
  const data = await getPublicPortfolioData();
  if (!data || !data.config.satelliteDemo) notFound();
  const demo = data.config.satelliteDemo;

  return (
    <div className="portfolio-page">
      <main className="container listing satellite-standalone">
        <Link className="text-link" href="/">← Back to portfolio</Link>
        <SatelliteReveal demo={demo} project={data.projects.find(project => project.slug === demo.projectSlug)} />
      </main>
    </div>
  );
}

import { StudioAnalytics } from '@/components/studio-analytics';

export const metadata = { title: 'Analytics' };

export default function AnalyticsPage() {
  return (
    <main className="studio-shell">
      <StudioAnalytics />
    </main>
  );
}

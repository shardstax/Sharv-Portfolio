import type { Metadata } from 'next';
import { StudioNavigation } from '@/components/studio-navigation';
import '../../studio.css';

export const metadata: Metadata = { title: 'Studio', robots: { index: false, follow: false } };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio-app">
      <StudioNavigation />
      <div className="studio-main">{children}</div>
    </div>
  );
}

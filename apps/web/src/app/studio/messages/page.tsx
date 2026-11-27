import { StudioMessages } from '@/components/studio-messages';

export const metadata = { title: 'Messages' };

export default function MessagesPage() {
  return (
    <main className="studio-shell">
      <StudioMessages />
    </main>
  );
}

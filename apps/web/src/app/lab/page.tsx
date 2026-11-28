import type { Metadata } from 'next';
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { notFound } from 'next/navigation';
import { LabExperience } from '@/components/lab/lab-experience';
import { workCards } from '@/components/lab/work';
import { getLabData } from '@/lib/content';
import './lab.css';
import './lab-work.css';
import './lab-contact.css';
import './lab-gate.css';
import './lab-motion.css';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--lab-display', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--lab-mono', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const name = (await getLabData())?.profile.name;
  return {
    title: name ? `${name} · Lab` : 'Lab',
    description: 'An interactive portrait of the work and the person behind it.',
  };
}

export default async function LabPage() {
  const data = await getLabData();
  if (!data) notFound();
  return (
    <LabExperience
      lab={data.lab}
      name={data.profile.name}
      role={data.profile.role}
      experience={data.experience}
      skills={data.skills}
      projects={data.projects.map(({ title, slug, tags, skillIds }) => ({ title, slug, tags, skillIds }))}
      works={workCards(data.projects)}
      contact={data.contact}
      resume={!!data.profile.resumeMediaId}
      contactForm={data.contactForm}
      fonts={`${display.variable} ${mono.variable}`}
      displayFamily={display.style.fontFamily}
    />
  );
}

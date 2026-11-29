import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LabExperience } from '@/components/lab/lab-experience';
import { workCards } from '@/components/lab/work';
import { getLabData } from '@/lib/content';
import { display, mono } from './fonts';
import './lab.css';
import './lab-work.css';
import './lab-contact.css';
import './lab-gate.css';
import './lab-motion.css';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getLabData();
  const name = data?.profile.name;
  const title = name ? `${name} · Lab` : 'Lab';
  const description = 'An interactive portrait of the work and the person behind it.';
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/lab' },
    twitter: { card: 'summary_large_image', title, description },
    ...(data?.origin ? { metadataBase: new URL(data.origin) } : {}),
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

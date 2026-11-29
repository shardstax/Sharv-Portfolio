import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LabExperience } from '@/components/lab/lab-experience';
import { availableDrawers, resolveChapters, type DrawerContent } from '@/components/lab/story/chapters';
import { workCards } from '@/components/lab/work';
import { getLabData } from '@/lib/content';
import { display, mono } from './fonts';
import './lab.css';
import './lab-work.css';
import './lab-contact.css';
import './lab-gate.css';
import './lab-motion.css';
import './lab-story.css';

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
  const { profile, currentRole, projects, skills, experience } = data;
  const drawers: DrawerContent = {
    name: profile.name,
    skills,
    role:
      (currentRole &&
        experience.find(
          (entry) => entry.title === currentRole.role && entry.organization === currentRole.company,
        )) ||
      null,
    works: workCards(projects),
    contactForm: data.contactForm,
  };
  const chapters = resolveChapters(data.story, {
    name: profile.name,
    values: {
      name: profile.name,
      projects: projects.length,
      role: currentRole?.role,
      company: currentRole?.company,
    },
    current: currentRole,
    drawers: availableDrawers(drawers),
  });
  return (
    <LabExperience
      lab={data.lab}
      name={profile.name}
      chapters={chapters}
      drawers={drawers}
      context={{
        projects: projects.map(({ slug, title }) => ({ slug, title })),
        skills: skills.flatMap((category) => category.skills),
        tags: [...new Set(projects.flatMap((project) => project.tags))],
      }}
      contact={data.contact}
      resume={!!profile.resumeMediaId}
      fonts={`${display.variable} ${mono.variable}`}
      displayFamily={display.style.fontFamily}
    />
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LabCase, type CaseStudy } from '@/components/lab/case/lab-case';
import { workCards } from '@/components/lab/work';
import { codeLink, resolveBlueprint } from '@/lib/blueprint';
import { getLabData, getPublicPortfolioData } from '@/lib/content';
import { display, mono } from '../../fonts';
import '../../lab.css';
import '../../lab-work.css';
import '../../lab-motion.css';
import '../../lab-case.css';

type CaseRouteProps = { params: Promise<{ slug: string }> };

/** The project as the Lab tells it, with the Lab's own order deciding what comes next. */
async function caseStudy(slug: string): Promise<CaseStudy | null> {
  const [lab, site] = await Promise.all([getLabData(), getPublicPortfolioData()]);
  if (!lab || !site) return null;
  const index = lab.projects.findIndex((project) => project.slug === slug);
  const project = site.projects.find((item) => item.slug === slug);
  if (index < 0 || !project) return null;
  const resolved = resolveBlueprint(project, site.blueprints[project.slug]);
  const repository = resolved.source === 'repository' ? resolved.blueprint : null;
  const next = lab.projects.length > 1 ? lab.projects[(index + 1) % lab.projects.length] : null;
  return {
    name: lab.profile.name,
    accent: lab.lab.accent,
    secondary: lab.lab.accentSecondary,
    index,
    count: lab.projects.length,
    work: workCards([project])[0],
    tags: repository?.stack.length ? repository.stack : project.tags,
    headline: repository?.headline || null,
    metrics: (repository?.metrics ?? []).map(({ value, label }) => ({ value, label })),
    steps: (repository?.flow.steps ?? []).map((step) => ({
      label: step.label,
      detail: step.detail || '',
      href: codeLink(resolved, step.path),
    })),
    decisions: (repository?.decisions ?? []).map((decision) => ({
      question: decision.question,
      answer: decision.answer,
      tradeoff: decision.tradeoff || '',
      href: codeLink(resolved, decision.path),
    })),
    sections: project.sections,
    gallery: project.gallery ?? [],
    next: next ? { slug: next.slug, title: next.title, summary: next.summary } : null,
  };
}

export async function generateMetadata({ params }: CaseRouteProps): Promise<Metadata> {
  const story = await caseStudy((await params).slug);
  if (!story) return {};
  return { title: `${story.work.title} · Lab`, description: story.work.summary };
}

export default async function LabCasePage({ params }: CaseRouteProps) {
  const story = await caseStudy((await params).slug);
  if (!story) notFound();
  return <LabCase story={story} fonts={`${display.variable} ${mono.variable}`} />;
}

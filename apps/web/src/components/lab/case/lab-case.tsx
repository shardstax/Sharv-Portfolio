'use client';

import Link from 'next/link';
import Lenis from 'lenis';
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from 'react';
import { Cursor } from '../chrome/cursor';
import { useLabReveal } from '../motion/use-lab-reveal';
import { useLabTilt } from '../motion/use-lab-tilt';
import { WorkCover } from '../sections/work-cover';
import { WorkLinks } from '../sections/work-links';
import type { LabWork } from '../work';
import { CaseChapters } from './case-chapters';

export type CaseStudy = {
  name: string;
  accent: string;
  secondary: string;
  index: number;
  count: number;
  work: LabWork;
  tags: string[];
  headline: string | null;
  metrics: { value: string; label: string }[];
  steps: { label: string; detail: string; href: string | null }[];
  decisions: { question: string; answer: string; tradeoff: string; href: string | null }[];
  sections: { heading: string; body: string }[];
  gallery: { id: string; alt: string }[];
  next: { slug: string; title: string; summary: string } | null;
};

const pad = (value: number) => String(value).padStart(2, '0');

/** Follows a media query on the client; on the server it is treated as not matching. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** Smooth scrolling, and the page's reading progress for the line along the top. */
function useCaseScroll(root: RefObject<HTMLElement | null>, motion: boolean) {
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const lenis =
      motion && !matchMedia('(any-pointer: coarse)').matches
        ? new Lenis({ autoRaf: true, lerp: 0.08 })
        : null;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const total = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      container.style.setProperty('--lab-page', (scrollY / total).toFixed(4));
      container.querySelectorAll<HTMLElement>('[data-case-track]').forEach((track) => {
        const rect = track.getBoundingClientRect();
        const through = (innerHeight * 0.6 - rect.top) / Math.max(1, rect.height);
        track.style.setProperty('--lab-through', Math.min(1, Math.max(0, through)).toFixed(4));
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      lenis?.destroy();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [root, motion]);
}

/** A project told in the Lab's own language: dark, layered and moving, without leaving the Lab. */
export function LabCase({ story, fonts }: { story: CaseStudy; fonts: string }) {
  const root = useRef<HTMLDivElement>(null);
  const motion = !useMedia('(prefers-reduced-motion: reduce)');
  const mouse = useMedia('(hover: hover) and (pointer: fine)');
  useLabReveal(root, motion);
  useLabTilt(root, motion && mouse);
  useCaseScroll(root, motion);
  const { work } = story;
  return (
    <div
      className={`lab lab-case ${fonts}`}
      ref={root}
      data-entered="true"
      data-enhanced="true"
      style={{ '--lab-accent': story.accent, '--lab-secondary': story.secondary } as CSSProperties}
    >
      <div className="lab-stars" aria-hidden="true" />
      <div className="lab-case-progress" aria-hidden="true" />
      <header className="lab-case-bar">
        <Link href="/lab" className="lab-case-back">
          <span aria-hidden="true">←</span> Back to the Lab
        </Link>
        <p className="lab-label">
          Case study {pad(story.index + 1)} / {pad(story.count)}
        </p>
      </header>
      <main className="lab-case-main" id="lab-content">
        <section className="lab-case-hero" data-reveal-group>
          <div className="lab-case-intro">
            <p className="lab-label" data-reveal>
              {story.name}
            </p>
            <h1 className="lab-case-title" data-reveal="line">
              <span className="lab-reveal-line">{work.title}</span>
            </h1>
            <p className="lab-case-summary" data-reveal>
              {work.summary}
            </p>
            {story.headline && story.headline !== work.summary && (
              <p className="lab-case-headline" data-reveal>
                {story.headline}
              </p>
            )}
            <div data-reveal>
              <WorkLinks work={work} caseStudy={false} />
            </div>
            <ul className="lab-chips" aria-label="Technologies" data-reveal>
              {story.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          </div>
          <div className="lab-panel lab-case-cover" data-reveal>
            <WorkCover work={work} />
          </div>
        </section>
        <CaseChapters story={story} />
        {story.next && (
          <Link href={`/lab/projects/${story.next.slug}`} className="lab-case-next" data-reveal>
            <span className="lab-label">Next project</span>
            <span className="lab-case-next-title">
              {story.next.title} <span aria-hidden="true">→</span>
            </span>
            <span className="lab-case-next-summary">{story.next.summary}</span>
          </Link>
        )}
        <footer className="lab-case-footer">
          <Link href="/lab">← Back to the Lab</Link>
          <p>
            © {new Date().getFullYear()} {story.name}
          </p>
        </footer>
      </main>
      {motion && mouse && <Cursor />}
    </div>
  );
}

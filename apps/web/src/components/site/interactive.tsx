'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from './icons';

/** Email address with a one-click copy button. */
export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <span className={'pf-copy ' + (className ?? '')}>
      <a href={'mailto:' + email}>{email}</a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
          } catch {
            window.location.assign('mailto:' + email);
          }
        }}
        aria-label={copied ? 'Email copied' : 'Copy email address'}
        data-copied={copied}
      >
        {copied ? <Check size={15} /> : <Copy size={15} />}
        <span className="pf-copy-tip" role="status">
          {copied ? 'Copied' : ''}
        </span>
      </button>
    </span>
  );
}

type Category = { name: string; description: string; skills: string[] };

/** Skill grid: hover or focus a skill to see which projects used it. */
export function SkillsExplorer({
  categories,
  usage,
}: {
  categories: Category[];
  usage: Record<string, string[]>;
}) {
  const [active, setActive] = useState<string | null>(null);
  const used = active ? (usage[active.toLowerCase()] ?? []) : [];
  return (
    <div className="pf-skills" onMouseLeave={() => setActive(null)}>
      <div className="pf-skills-grid">
        {categories.map((category, index) => (
          <article
            className="pf-skill-card pf-spot"
            key={category.name}
            data-reveal
            style={{ '--d': index } as React.CSSProperties}
          >
            <h3>{category.name}</h3>
            {category.description && <p>{category.description}</p>}
            <ul aria-label={category.name + ' skills'}>
              {category.skills.map((skill) => {
                return (
                  <li key={skill}>
                    <button
                      type="button"
                      className={'pf-skill' + (active === skill ? ' is-active' : '')}
                      onMouseEnter={() => setActive(skill)}
                      onFocus={() => setActive(skill)}
                      onBlur={() => setActive(null)}
                      aria-describedby="pf-skill-readout"
                    >
                      {skill}
                    </button>
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
      <p className="pf-skill-readout" id="pf-skill-readout" aria-live="polite">
        {active ? (
          used.length ? (
            <>
              <strong>{active}</strong> <span className="pf-readout-arrow">→</span> shipped in{' '}
              {used.map((title) => (
                <span className="pf-readout-tag" key={title}>
                  {title}
                </span>
              ))}
            </>
          ) : (
            <>
              <strong>{active}</strong> <span className="pf-readout-arrow">→</span> part of my day-to-day
              toolkit
            </>
          )
        ) : (
          <>Hover a skill to see where I&rsquo;ve used it.</>
        )}
      </p>
    </div>
  );
}

/** Case study table of contents that tracks the section being read. */
export function CaseToc({ sections }: { sections: { id: string; heading: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? '');
  useEffect(() => {
    const nodes = sections
      .map((section) => document.getElementById(section.id))
      .filter((el): el is HTMLElement => !!el);
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = nodes.find((node) => visible.has(node.id));
        if (first) setActive(first.id);
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    nodes.forEach((node) => observer.observe(node));
    // The last chapter may never reach the tracking band, so select it at the bottom of the page.
    const onScroll = () => {
      const last = nodes.at(-1);
      if (last && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160)
        setActive(last.id);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [sections]);
  return (
    <nav className="pf-toc" aria-label="Case study sections">
      <p className="pf-label">On this page</p>
      <ol>
        {sections.map((section, index) => (
          <li key={section.id}>
            <a href={'#' + section.id} className={active === section.id ? 'is-active' : undefined}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {section.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

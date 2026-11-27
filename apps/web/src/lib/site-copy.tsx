import type { ReactNode } from 'react';

/** Headings and short texts editable in Studio → Settings → Site text. Wrap a word in *asterisks* to highlight it. */
export const COPY_DEFAULTS = {
  workTitle: 'Selected *work*',
  experienceTitle: 'Where I’ve *worked*',
  skillsTitle: 'Technical *toolkit*',
  aboutTitle: 'A bit *about me*',
  journalTitle: 'Engineering *notes*',
  contactTitle: 'Have a role or a hard problem in mind? *Let’s talk.*',
  contactText: 'The quickest way to reach me is email. I usually reply within a day.',
  projectsTitle: 'Things I’ve *built*',
  projectsIntro:
    'Each case study covers the problem, the engineering decisions, and the trade-offs behind them.',
} as const;

export type CopyKey = keyof typeof COPY_DEFAULTS;
export type SiteCopy = Partial<Record<CopyKey, string | null>>;

export const COPY_LABELS: Record<CopyKey, string> = {
  workTitle: 'Projects section title',
  experienceTitle: 'Experience section title',
  skillsTitle: 'Skills section title',
  aboutTitle: 'About section title',
  journalTitle: 'Journal section title',
  contactTitle: 'Contact heading',
  contactText: 'Contact text',
  projectsTitle: 'Projects page title',
  projectsIntro: 'Projects page introduction',
};

export function copyText(copy: SiteCopy | undefined | null, key: CopyKey) {
  const value = copy?.[key]?.trim();
  return value || COPY_DEFAULTS[key];
}

/** Renders text with *highlighted* words as gradient emphasis. */
function rich(text: string): ReactNode {
  return text
    .split(/(\*[^*]+\*)/)
    .map((part, i) => (/^\*[^*]+\*$/.test(part) ? <em key={i}>{part.slice(1, -1)}</em> : part));
}

export const copyNode = (copy: SiteCopy | undefined | null, key: CopyKey) => rich(copyText(copy, key));

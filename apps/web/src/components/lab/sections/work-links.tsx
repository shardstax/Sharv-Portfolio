import Link from 'next/link';
import type { LabWork } from '../work';

export function WorkLinks({
  work,
  focusable = true,
  caseStudy = true,
}: {
  work: LabWork;
  focusable?: boolean;
  caseStudy?: boolean;
}) {
  const tabIndex = focusable ? undefined : -1;
  return (
    <p className="lab-work-links">
      {caseStudy && (
        <Link href={`/lab/projects/${encodeURIComponent(work.slug)}`} tabIndex={tabIndex}>
          Case study <span aria-hidden="true">→</span>
        </Link>
      )}
      {work.sourceUrl && (
        <a href={work.sourceUrl} target="_blank" rel="noreferrer" tabIndex={tabIndex}>
          Source
        </a>
      )}
      {work.liveUrl && (
        <a href={work.liveUrl} target="_blank" rel="noreferrer" tabIndex={tabIndex}>
          Live
        </a>
      )}
    </p>
  );
}

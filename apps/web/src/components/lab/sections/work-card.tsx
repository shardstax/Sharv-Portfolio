import type { LabWork } from '../work';
import { WorkCover } from './work-cover';

export function WorkLinks({ work, focusable = true }: { work: LabWork; focusable?: boolean }) {
  const tabIndex = focusable ? undefined : -1;
  return (
    <p className="lab-work-links">
      <a href={`/projects/${encodeURIComponent(work.slug)}`} tabIndex={tabIndex}>
        Case study <span aria-hidden="true">→</span>
      </a>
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

export function WorkCard({
  work,
  index,
  count,
  front,
  ring,
  onOpen,
}: {
  work: LabWork;
  index: number;
  count: number;
  front: boolean;
  ring: boolean;
  onOpen: (index: number, card: HTMLElement) => void;
}) {
  // On the ring only the front card is interactive; in the phone list every card is.
  const reachable = front || !ring;
  return (
    <article
      className="lab-work-card"
      data-lab-card={index}
      data-front={front || undefined}
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${count}: ${work.title}`}
      aria-hidden={reachable ? undefined : true}
    >
      <WorkCover work={work} />
      <div className="lab-work-body">
        <h3>
          <button
            type="button"
            aria-haspopup="dialog"
            tabIndex={reachable ? undefined : -1}
            onClick={(event) => onOpen(index, event.currentTarget.closest('article') as HTMLElement)}
          >
            {work.title}
          </button>
        </h3>
        <p className="lab-work-summary">{work.summary}</p>
        <ul className="lab-chips" aria-label="Technologies">
          {work.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <WorkLinks work={work} focusable={reachable} />
      </div>
    </article>
  );
}

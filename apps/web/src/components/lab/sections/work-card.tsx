import { orbitAngle, type LabWork } from '../work';
import { WorkCover } from './work-cover';

/** The orbit is viewed from above. Its near edge sits at the card plane (z = 0). */
export function paintOrbit(cards: HTMLElement[], position: number, width: number, cardWidth: number) {
  const depth = Math.min(width * 0.32, 380);
  const radius = width * 0.47 * (1 + depth / 1200) - cardWidth * 0.57;
  const step = (2 * Math.PI) / cards.length;
  cards.forEach((card, slot) => {
    const angle = orbitAngle(slot - position, cards.length);
    const x = Math.sin(angle);
    const z = Math.cos(angle) - 1;
    const distance = -z / 2;
    // 1 for the card in front, falling to 0 one slot away: the front card always clearly leads.
    const offset = Math.atan2(x, Math.cos(angle));
    const focus = Math.max(0, 1 - Math.abs(offset) / step);
    const scale = 0.74 + 0.26 * focus - distance * 0.18;
    card.style.transform = `translate(-50%, -50%) translate3d(${x * radius}px, ${z * 10}svh, ${z * depth - (1 - focus) * 90}px) rotateY(${-x * 32}deg) scale(${scale})`;
    card.style.filter =
      focus > 0.999
        ? ''
        : `brightness(${0.42 + 0.58 * focus - distance * 0.3}) saturate(${0.6 + 0.4 * focus}) blur(${(1 - focus) * 1.6 + distance * 3}px)`;
    // Only the front card and its near neighbours show; the far side of the orbit stays dark so
    // the stage never turns into a pile of overlapping cards.
    const fade = Math.min(1, Math.max(0, (distance - 0.38) / 0.24));
    card.style.opacity = String(1 - fade);
    card.style.visibility = fade === 1 ? 'hidden' : '';
    card.style.zIndex = String(Math.round(1000 * (1 - distance)));
  });
}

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
  copy,
  onOpen,
}: {
  work: LabWork;
  index: number;
  count: number;
  front: boolean;
  copy: boolean;
  onOpen: (card: HTMLElement) => void;
}) {
  return (
    <article
      className="lab-work-card"
      data-lab-card={index}
      data-front={front || undefined}
      data-copy={copy || undefined}
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${count}: ${work.title}`}
      aria-hidden={!front || undefined}
      onClick={(event) => {
        if (!front || (event.target instanceof Element && !event.target.closest('a, button')))
          onOpen(event.currentTarget);
      }}
    >
      <WorkCover work={work} />
      <div className="lab-work-body">
        <h3>
          <button
            type="button"
            aria-haspopup="dialog"
            tabIndex={front ? undefined : -1}
            onClick={(event) => onOpen(event.currentTarget.closest('article') as HTMLElement)}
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
        <WorkLinks work={work} focusable={front} />
      </div>
    </article>
  );
}

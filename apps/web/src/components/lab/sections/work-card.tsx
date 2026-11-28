import { coverflowPose, type LabWork } from '../work';
import { WorkCover } from './work-cover';

export function animateWorkCards(
  cards: HTMLElement[],
  titles: HTMLElement[],
  select: (index: number) => void,
) {
  let target = 0;
  let spread = 0;
  const shown = cards.map(() => 0);
  let frame = 0;
  let last = 0;
  let tiltX = 0,
    tiltY = 0,
    aimX = 0,
    aimY = 0;

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.08, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const damp = (current: number, goal: number, rate: number) =>
      Math.abs(current - goal) < 0.001 ? goal : goal + (current - goal) * Math.exp(-rate * dt);
    tiltX = damp(tiltX, aimX, 14);
    tiltY = damp(tiltY, aimY, 14);
    let moving = tiltX !== aimX || tiltY !== aimY;
    let nearest = 0,
      closest = Infinity;
    cards.forEach((card, i) => {
      const previous = shown[i];
      shown[i] = damp(previous, target, 15 - 2 * Math.min(2, Math.abs(i - target)));
      moving ||= shown[i] !== target;
      const offset = i - shown[i];
      const distance = Math.abs(offset);
      if (distance < closest) {
        closest = distance;
        nearest = i;
      }
      const pose = coverflowPose(offset);
      const hidden = pose.opacity === 0;
      if (hidden && card.style.visibility === 'hidden') return;
      card.style.visibility = hidden ? 'hidden' : '';
      card.style.zIndex = String(Math.round(100 * pose.opacity));
      card.style.opacity = String(pose.opacity);
      const influence = Math.max(0, 1 - distance);
      card.style.transform = `translate(-50%, -50%) translate3d(${pose.x * spread}px, ${Math.min(2, distance) * 14}px, ${pose.depth}px) rotateY(${pose.angle + tiltX * influence}deg) rotateX(${tiltY * influence}deg) scale(${pose.scale})`;
      card.style.filter =
        distance < 0.01 ? '' : `blur(${pose.blur}px) brightness(${0.64 + 0.36 * influence})`;
      const title = titles[i];
      title.style.opacity = String(influence);
      title.style.transform = `translateX(${offset * 10}%)`;
      title.style.clipPath = `inset(0 ${offset < 0 ? (1 - influence) * 100 : 0}% 0 ${offset > 0 ? (1 - influence) * 100 : 0}%)`;
    });
    select(nearest);
    if (moving) schedule();
    else last = 0;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  return {
    layout(width: number, cardWidth: number, position: number) {
      spread = (width * 0.47 - cardWidth * 0.39) * Math.SQRT2;
      shown.fill(position);
      target = position;
      schedule();
    },
    move(position: number) {
      target = position;
      schedule();
    },
    tilt(x: number, y: number) {
      aimX = x;
      aimY = y;
      schedule();
    },
    dispose() {
      cancelAnimationFrame(frame);
      cards.forEach((card) => card.removeAttribute('style'));
      titles.forEach((title) => title.removeAttribute('style'));
    },
  };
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
  onOpen,
}: {
  work: LabWork;
  index: number;
  count: number;
  front: boolean;
  onOpen: (index: number, card: HTMLElement) => void;
}) {
  return (
    <article
      className="lab-work-card"
      data-lab-card={index}
      data-front={front || undefined}
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${count}: ${work.title}`}
      aria-hidden={!front || undefined}
      onClick={(event) => {
        if (event.target instanceof Element && !event.target.closest('a, button'))
          onOpen(index, event.currentTarget);
      }}
    >
      <WorkCover work={work} />
      <div className="lab-work-body">
        <h3>
          <button
            type="button"
            aria-haspopup="dialog"
            tabIndex={front ? undefined : -1}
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
        <WorkLinks work={work} focusable={front} />
      </div>
    </article>
  );
}

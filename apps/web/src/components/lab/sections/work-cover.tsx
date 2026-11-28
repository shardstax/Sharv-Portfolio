import Image from 'next/image';
import { monogram, seeded, type LabWork } from '../work';

/** Generated art for projects without a cover: contour lines seeded by the slug. */
function Contours({ slug }: { slug: string }) {
  const random = seeded(slug);
  const lines = Array.from({ length: 9 }, (_, row) => {
    const y = 18 + row * 9;
    const lift = 6 + random() * 10;
    const phase = random() * Math.PI * 2;
    const points = Array.from({ length: 13 }, (_, i) => {
      const x = i * 20;
      return `${x},${(y + Math.sin(i * 0.7 + phase) * lift * (0.4 + row / 12)).toFixed(1)}`;
    });
    return <polyline key={row} points={points.join(' ')} style={{ opacity: 0.18 + row * 0.07 }} />;
  });
  return (
    <svg
      className="lab-cover-art"
      viewBox="0 0 240 110"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`lab-cover-${slug}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--lab-accent)" />
          <stop offset="1" stopColor="var(--lab-secondary)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#lab-cover-${slug})`} strokeWidth="0.6">
        {lines}
      </g>
    </svg>
  );
}

export function WorkCover({ work }: { work: LabWork }) {
  return (
    <div className="lab-cover">
      {work.coverMediaId ? (
        <Image
          src={`/api/v1/public/media/${encodeURIComponent(work.coverMediaId)}`}
          alt={work.coverAlt ?? ''}
          fill
          sizes="(max-width: 720px) 86vw, 440px"
          draggable={false}
          unoptimized
        />
      ) : (
        <>
          <Contours slug={work.slug} />
          <span className="lab-cover-mark" aria-hidden="true">
            {monogram(work.title)}
          </span>
        </>
      )}
    </div>
  );
}

import Image from 'next/image';
import { memo, useId } from 'react';
import { monogram, seeded, type LabWork } from '../work';

/** Nested contours share a silhouette, giving each project its own topography. */
function Contours({ slug }: { slug: string }) {
  const gradient = useId();
  const random = seeded(slug);
  const phase = random() * Math.PI * 2;
  const twist = 0.3 + random() * 0.7;
  const shape = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    const r = 100 * (1 + 0.18 * Math.sin(3 * a + phase) + 0.09 * Math.cos(5 * a - phase));
    return `${(Math.cos(a + twist) * r).toFixed(1)},${(Math.sin(a + twist) * r).toFixed(1)}`;
  });
  return (
    <svg
      className="lab-cover-art"
      viewBox="0 0 240 110"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <polygon id={`${gradient}-contour`} points={shape.join(' ')} vectorEffect="non-scaling-stroke" />
        <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--lab-accent)" />
          <stop offset="1" stopColor="var(--lab-secondary)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${gradient})`} strokeWidth="1">
        {Array.from({ length: 26 }, (_, row) => {
          const radius = 0.05 + row * 0.04;
          return (
            <use
              key={row}
              href={`#${gradient}-contour`}
              transform={`translate(${122 - row * 0.9} ${57 + row * 0.42}) scale(${radius * 1.24} ${radius * 0.78}) rotate(${row * 0.9})`}
              opacity={row % 5 === 0 ? 0.85 : 0.38}
            />
          );
        })}
      </g>
    </svg>
  );
}

export const WorkCover = memo(function WorkCover({ work }: { work: LabWork }) {
  return (
    <div className="lab-cover">
      {work.coverMediaId ? (
        <Image
          src={`/api/v1/public/media/${encodeURIComponent(work.coverMediaId)}`}
          alt={work.coverAlt ?? ''}
          fill
          sizes="(max-width: 720px) 86vw, 48vw"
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
});

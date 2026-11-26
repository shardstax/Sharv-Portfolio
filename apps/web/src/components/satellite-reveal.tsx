'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { SatelliteConfig } from '@/lib/types';

export function SatelliteReveal({ demo, project }: { demo: SatelliteConfig; project?: { slug: string; title: string } }) {
  const [split, setSplit] = useState(50);
  function moveDivider(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - bounds.left) / bounds.width;
    setSplit(Math.round(Math.max(0, Math.min(1, fraction)) * 100));
  }

  return (
    <section className="portfolio-hero-demo satellite-demo" id="satellite-reveal" aria-labelledby="satellite-title">
      <h3 id="satellite-title">The Satellite Reveal</h3>
      <div className="satellite-images" style={{ '--satellite-split': split + '%' } as React.CSSProperties}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          moveDivider(event);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) moveDivider(event);
        }}>
        <Image src={'/api/v1/public/media/' + demo.beforeId} alt={demo.beforeAlt} width={960} height={600} loading="eager" draggable={false} unoptimized />
        <Image src={'/api/v1/public/media/' + demo.afterId} alt={demo.afterAlt} width={960} height={600} loading="eager" draggable={false} unoptimized />
        <span className="satellite-divider" aria-hidden="true" />
        <span className="satellite-handle" aria-hidden="true">‹ ›</span>
        <span className="satellite-before" aria-hidden="true">Before</span>
        <span className="satellite-after" aria-hidden="true">After</span>
      </div>
      <div className="portfolio-trace-controls">
        <label htmlFor="satellite-split">Compare before and after</label>
        <output htmlFor="satellite-split">{split}% before</output>
        <input id="satellite-split" type="range" min={0} max={100} value={split}
          aria-valuetext={split + ' percent before, ' + (100 - split) + ' percent after'}
          style={{ '--trace-progress': split + '%' } as React.CSSProperties}
          onChange={event => setSplit(event.currentTarget.valueAsNumber)} />
      </div>
      {(demo.caption || demo.credit || demo.sourceUrl) && (
        <div className="satellite-credit">
          {demo.caption && <p>{demo.caption}</p>}
          {demo.sourceUrl
            ? <a href={demo.sourceUrl} target="_blank" rel="noreferrer">{demo.credit || 'Image source'} ↗</a>
            : demo.credit && <small>{demo.credit}</small>}
        </div>
      )}
      {project && <Link className="satellite-project" href={'/projects/' + project.slug}>Explore {project.title} ↗</Link>}
    </section>
  );
}

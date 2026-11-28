'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { LabSettings } from '@/server/validation';

type Item = LabSettings['beyond'][number];
const src = (id: string) => `/api/v1/public/media/${encodeURIComponent(id)}`;
/** Depth per slot, repeating: how far each image floats from the page plane. */
const depths = [0.9, 0.35, 1.25, 0.6, 1.05, 0.45];

function Lightbox({ item, onClose }: { item: Item; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="lab-lightbox"
      aria-label={item.caption}
      onClose={onClose}
      onClick={() => dialog.current?.close()}
    >
      <figure>
        <Image src={src(item.mediaId)} alt={item.caption} width={1600} height={1200} unoptimized />
        <figcaption>{item.caption}</figcaption>
      </figure>
      <button
        type="button"
        className="lab-work-close"
        aria-label="Close image"
        onClick={() => dialog.current?.close()}
      >
        <span aria-hidden="true">×</span>
      </button>
    </dialog>
  );
}

/** Life outside work: images drifting at different depths on scroll. */
export function Beyond({ title, items, motion }: { title: string; items: Item[]; motion: boolean }) {
  const gallery = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const el = gallery.current;
    if (!el || !motion || typeof IntersectionObserver === 'undefined') return;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const through = (innerHeight / 2 - (box.top + box.height / 2)) / innerHeight;
      el.style.setProperty('--lab-drift', through.toFixed(3));
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        addEventListener('scroll', request, { passive: true });
        request();
      } else {
        removeEventListener('scroll', request);
      }
    });
    seen.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      removeEventListener('scroll', request);
      el.style.removeProperty('--lab-drift');
    };
  }, [motion]);

  return (
    <div className="lab-beyond" data-reveal-group>
      <h2 className="lab-section-title" data-reveal="line">
        <span className="lab-reveal-line">{title}</span>
      </h2>
      <ul className="lab-gallery" ref={gallery}>
        {items.map((item, i) => (
          <li
            key={item.mediaId + i}
            style={{ '--lab-depth': depths[i % depths.length] } as React.CSSProperties}
            data-reveal
          >
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(i)}>
              <Image
                src={src(item.mediaId)}
                alt={item.caption}
                width={640}
                height={800}
                sizes="(max-width: 720px) 80vw, 30vw"
                unoptimized
              />
              <span className="lab-gallery-caption">{item.caption}</span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Lightbox item={items[open]} onClose={() => setOpen(null)} />}
    </div>
  );
}

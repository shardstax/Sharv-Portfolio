'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, LinkIcon, Mail, MapPin, SocialIcon } from './icons';

export type SummaryData = {
  name: string;
  role: string;
  location: string | null;
  intro: string;
  current: string | null;
  stack: string[];
  projects: { title: string; summary: string; href: string; point: string | null }[];
  education: string | null;
  email: string;
  resumeUrl: string | null;
  socials: { label: string; url: string }[];
};

export const openSummary = () => window.dispatchEvent(new Event('pf:summary'));

/** "30-second view": everything a recruiter needs on one printable card. Also reachable at /#summary. */
export function SummaryView({ data }: { data: SummaryData }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  const open = useCallback(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  useEffect(() => {
    const fromHash = () => {
      if (location.hash === '#summary') open();
    };
    fromHash();
    window.addEventListener('pf:summary', open);
    window.addEventListener('hashchange', fromHash);
    return () => {
      window.removeEventListener('pf:summary', open);
      window.removeEventListener('hashchange', fromHash);
    };
  }, [open]);

  const close = () => dialog.current?.close();
  const onClose = () => {
    if (location.hash === '#summary') history.replaceState(null, '', location.pathname + location.search);
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + '/#summary');
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <dialog
      ref={dialog}
      className="pf-summary"
      aria-labelledby="pf-summary-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className="pf-summary-card">
        <header className="pf-summary-head">
          <div>
            <p className="pf-label">30-second view</p>
            <h2 id="pf-summary-title">{data.name}</h2>
            <p className="pf-summary-role">
              {data.role}
              {data.location && (
                <>
                  <span aria-hidden="true"> · </span>
                  <MapPin size={13} /> {data.location}
                </>
              )}
            </p>
          </div>
          <button type="button" className="pf-summary-close" onClick={close} aria-label="Close summary">
            ×
          </button>
        </header>
        <p className="pf-summary-intro">{data.intro}</p>
        <dl className="pf-summary-facts">
          {data.current && (
            <div>
              <dt>Now</dt>
              <dd>{data.current}</dd>
            </div>
          )}
          {!!data.stack.length && (
            <div>
              <dt>Stack</dt>
              <dd>{data.stack.join(' · ')}</dd>
            </div>
          )}
          {data.education && (
            <div>
              <dt>Education</dt>
              <dd>{data.education}</dd>
            </div>
          )}
        </dl>
        {!!data.projects.length && (
          <div className="pf-summary-projects">
            <p className="pf-label">Top projects</p>
            {data.projects.map((project) => (
              <a key={project.href} href={project.href} className="pf-summary-project" onClick={close}>
                <strong>{project.title}</strong>
                <span>{project.summary}</span>
                {project.point && <em>{project.point}</em>}
              </a>
            ))}
          </div>
        )}
        <div className="pf-summary-actions">
          <a className="pf-btn pf-btn-primary" href={'mailto:' + data.email}>
            <Mail size={16} /> {data.email}
          </a>
          {data.resumeUrl && (
            <a className="pf-btn" href={data.resumeUrl}>
              <Download size={16} /> Resume
            </a>
          )}
          {data.socials.map((s) => (
            <a key={s.url} className="pf-btn" href={s.url} target="_blank" rel="noreferrer">
              <SocialIcon label={s.label} /> {s.label}
            </a>
          ))}
        </div>
        <footer className="pf-summary-foot">
          <button type="button" className="pf-link pf-link-muted" onClick={copyLink}>
            {copied ? (
              <>
                <Check size={14} /> Link copied
              </>
            ) : (
              <>
                <LinkIcon size={14} /> Copy link to this view
              </>
            )}
          </button>
          <button type="button" className="pf-link pf-link-muted" onClick={() => window.print()}>
            Print / save as PDF
          </button>
        </footer>
      </div>
    </dialog>
  );
}

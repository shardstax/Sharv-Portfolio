'use client';

import { useState } from 'react';
import type { ContactLinks } from '@/lib/types';

function EmailButton({ email }: { email: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setStatus('Email address copied');
    } catch {
      setStatus('Could not copy email address');
    }
  }
  return (
    <div className="lab-contact-email" data-reveal>
      <a className="lab-button lab-button-primary" href={`mailto:${email}`}>
        {email} <span aria-hidden="true">↗</span>
      </a>
      <button
        className="lab-text-button lab-copy-email"
        type="button"
        onClick={copy}
        aria-label="Copy email address"
      >
        {status === 'Email address copied' ? 'Copied' : 'Copy'}
      </button>
      <span className="lab-sr" role="status">
        {status}
      </span>
    </div>
  );
}

/** The ways to get in touch, shown under the contact chapter's sentence. */
export function ContactDetails({ contact, resume }: { contact: ContactLinks; resume: boolean }) {
  const links = [...contact.socials, ...(resume ? [{ label: 'Resume', url: '/resume' }] : [])];
  return (
    <>
      {contact.email && <EmailButton key={contact.email} email={contact.email} />}
      {links.length > 0 && (
        <ul className="lab-contact-row" data-reveal>
          {links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer">
                {link.label} <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

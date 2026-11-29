'use client';

import { useState } from 'react';
import type { ContactLinks } from '@/lib/types';
import { useContactForm, type ContactField } from '@/components/site/use-contact-form';
import type { LabStore } from '../lab-store';

function LabContactForm({ firstName, store }: { firstName: string; store: LabStore }) {
  const { state, errors, problem, submit, reset } = useContactForm();

  if (state === 'sent')
    return (
      <div className="lab-panel lab-form lab-form-done" role="status">
        <p>
          <strong>Message sent.</strong> Thanks for reaching out to {firstName}.
        </p>
        <button type="button" className="lab-text-button" onClick={reset}>
          Send another
        </button>
      </div>
    );

  const field = (name: ContactField) => ({
    name,
    id: 'lab-contact-' + name,
    'aria-invalid': !!errors[name] || undefined,
    'aria-describedby': errors[name] ? 'lab-contact-' + name + '-error' : undefined,
  });
  const error = (name: ContactField) =>
    errors[name] && (
      <span className="lab-field-error" id={'lab-contact-' + name + '-error'}>
        {errors[name]}
      </span>
    );

  return (
    <form
      className="lab-panel lab-form"
      onSubmit={submit}
      onInput={() => {
        if (performance.now() - store.signalAt >= 50) store.signal();
      }}
      noValidate
      data-lab-contact-form
    >
      <p className="lab-label">Contact form</p>
      <div className="lab-form-row">
        <label htmlFor="lab-contact-name">
          <span>Name</span>
          <input {...field('name')} autoComplete="name" required maxLength={100} />
          {error('name')}
        </label>
        <label htmlFor="lab-contact-email">
          <span>Email</span>
          <input {...field('email')} type="email" autoComplete="email" required maxLength={254} />
          {error('email')}
        </label>
      </div>
      <label htmlFor="lab-contact-company">
        <span>
          Company <em>(optional)</em>
        </span>
        <input {...field('company')} autoComplete="organization" maxLength={120} />
        {error('company')}
      </label>
      <label htmlFor="lab-contact-message">
        <span>Message</span>
        <textarea
          {...field('message')}
          rows={4}
          required
          maxLength={4000}
          placeholder="A role, a project, or just a hello."
        />
        {error('message')}
      </label>
      {/* Hidden from people; bots that fill every field reveal themselves here. */}
      <div className="lab-form-trap" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {problem && (
        <p className="lab-form-problem" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="lab-send" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send message'} <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}

function ContactLink({
  label,
  address,
  href,
  external = false,
}: {
  label: string;
  address: string;
  href: string;
  external?: boolean;
}) {
  return (
    <a
      className="lab-contact-link"
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
    >
      <span className="lab-contact-link-label">{label}</span>
      <span className="lab-contact-address">{address}</span>
      <span className="lab-contact-arrow" aria-hidden="true">
        ↗
      </span>
    </a>
  );
}

function EmailRow({ email }: { email: string }) {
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
    <li data-reveal>
      <ContactLink label="Email" address={email} href={`mailto:${email}`} />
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
    </li>
  );
}

export function Contact({
  title,
  text,
  name,
  contact,
  resume,
  form,
  store,
}: {
  title: string;
  text: string | null;
  name: string;
  contact: ContactLinks;
  resume: boolean;
  form: boolean;
  store: LabStore;
}) {
  return (
    <div className="lab-contact">
      <div className="lab-contact-grid" data-form={form} data-reveal-group>
        <div className="lab-contact-reach">
          <p className="lab-label" data-reveal>
            Contact
          </p>
          <h2 className="lab-section-title" data-reveal="line" data-lab-contact-title>
            <span className="lab-reveal-line">{title}</span>
          </h2>
          {text && (
            <p className="lab-contact-text" data-reveal>
              {text}
            </p>
          )}
          <ul className="lab-contact-links">
            {contact.email && <EmailRow key={contact.email} email={contact.email} />}
            {contact.socials.map((social) => (
              <li key={social.url} data-reveal>
                <ContactLink
                  label={social.label}
                  address={social.url.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/[?#].*|\/$/g, '')}
                  href={social.url}
                  external
                />
              </li>
            ))}
            {resume && (
              <li data-reveal>
                <ContactLink label="Resume" address="Open PDF" href="/resume" external />
              </li>
            )}
          </ul>
        </div>
        {form && (
          <div data-reveal>
            <LabContactForm firstName={name.trim().split(/\s+/)[0]} store={store} />
          </div>
        )}
      </div>
    </div>
  );
}

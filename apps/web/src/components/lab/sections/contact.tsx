'use client';

import Link from 'next/link';
import type { ContactLinks } from '@/lib/types';
import { useContactForm, type ContactField } from '@/components/site/use-contact-form';

function LabContactForm({ firstName }: { firstName: string }) {
  const { state, errors, problem, submit, reset } = useContactForm();

  if (state === 'sent')
    return (
      <div className="lab-form lab-form-done" role="status">
        <p>
          <strong>Message sent.</strong> Thanks! {firstName} usually replies within a day or two.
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
    <form className="lab-form" onSubmit={submit} noValidate data-lab-contact-form>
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
      <button type="submit" className="lab-button lab-button-primary" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}

export function Contact({
  title,
  text,
  footerLine,
  name,
  contact,
  resume,
  form,
}: {
  title: string;
  text: string | null;
  footerLine: string | null;
  name: string;
  contact: ContactLinks;
  resume: boolean;
  form: boolean;
}) {
  return (
    <div className="lab-contact" data-form={form} data-reveal-group>
      <div className="lab-contact-heading" data-reveal="line">
        <h2 className="lab-contact-title lab-reveal-line" data-lab-contact-title>
          {title}
        </h2>
      </div>
      <div className="lab-contact-grid">
        <div className="lab-contact-reach">
          {text && (
            <p className="lab-contact-text" data-reveal>
              {text}
            </p>
          )}
          <ul className="lab-contact-links">
            {contact.email && (
              <li data-reveal>
                <a className="lab-button lab-button-primary" href={`mailto:${contact.email}`}>
                  Email <span aria-hidden="true">↗</span>
                </a>
              </li>
            )}
            {contact.socials.map((social) => (
              <li key={social.url} data-reveal>
                <a className="lab-button" href={social.url} target="_blank" rel="noreferrer">
                  {social.label} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
            {resume && (
              <li data-reveal>
                <a className="lab-button" href="/resume" target="_blank" rel="noreferrer">
                  Resume <span aria-hidden="true">↗</span>
                </a>
              </li>
            )}
          </ul>
          <Link className="lab-back" href="/" data-reveal>
            <span aria-hidden="true">←</span> Back to main site
          </Link>
        </div>
        {form && (
          <div data-reveal>
            <LabContactForm firstName={name.split(' ')[0]} />
          </div>
        )}
      </div>
      <span className="lab-beacon" aria-hidden="true" />
      <footer className="lab-footer" data-reveal>
        <p>{footerLine}</p>
        <p>
          © {new Date().getFullYear()} {name}
        </p>
      </footer>
    </div>
  );
}

'use client';

import { Check } from './icons';
import { useContactForm, type ContactErrors } from './use-contact-form';

/** The main site's contact form. Validation and spam protection live in useContactForm. */
export function ContactForm({ firstName }: { firstName: string }) {
  const { state, errors, problem, submit, reset } = useContactForm();

  if (state === 'sent') {
    return (
      <div className="pf-form-done" role="status">
        <span className="pf-form-done-icon" aria-hidden="true">
          <Check size={18} />
        </span>
        <p>
          <strong>Message sent.</strong> Thanks! {firstName} usually replies within a day or two.
        </p>
        <button type="button" className="pf-link pf-link-muted" onClick={reset}>
          Send another
        </button>
      </div>
    );
  }

  const field = (name: keyof ContactErrors) => ({
    name,
    id: 'pf-contact-' + name,
    'aria-invalid': !!errors[name] || undefined,
    'aria-describedby': errors[name] ? 'pf-contact-' + name + '-error' : undefined,
  });
  const error = (name: keyof ContactErrors) =>
    errors[name] && (
      <span className="pf-field-error" id={'pf-contact-' + name + '-error'}>
        {errors[name]}
      </span>
    );

  return (
    <form className="pf-form" onSubmit={submit} noValidate>
      <div className="pf-form-row">
        <label className="pf-field" htmlFor="pf-contact-name">
          <span>Name</span>
          <input {...field('name')} autoComplete="name" required maxLength={100} />
          {error('name')}
        </label>
        <label className="pf-field" htmlFor="pf-contact-email">
          <span>Email</span>
          <input {...field('email')} type="email" autoComplete="email" required maxLength={254} />
          {error('email')}
        </label>
      </div>
      <label className="pf-field" htmlFor="pf-contact-company">
        <span>
          Company <em>(optional)</em>
        </span>
        <input {...field('company')} autoComplete="organization" maxLength={120} />
        {error('company')}
      </label>
      <label className="pf-field" htmlFor="pf-contact-message">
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
      <div className="pf-form-trap" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {problem && (
        <p className="pf-form-problem" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="pf-btn pf-btn-primary" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}

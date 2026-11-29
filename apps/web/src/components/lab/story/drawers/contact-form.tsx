'use client';

import { useContactForm, type ContactField } from '@/components/site/use-contact-form';
import type { LabStore } from '../../lab-store';

export function ContactForm({ firstName, store }: { firstName: string; store: LabStore }) {
  const { state, errors, problem, submit, reset } = useContactForm();

  if (state === 'sent')
    return (
      <div className="lab-form lab-form-done" role="status">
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
      className="lab-form"
      onSubmit={submit}
      onInput={() => {
        if (performance.now() - store.signalAt >= 50) store.signal();
      }}
      noValidate
      data-lab-contact-form
    >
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

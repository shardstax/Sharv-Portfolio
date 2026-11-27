'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from './icons';

type Errors = Partial<Record<'name' | 'email' | 'company' | 'message', string>>;

/**
 * Contact form with quiet spam protection: a hidden field people never fill, a minimum time
 * on the page, and rate limits on the server. No CAPTCHA, no tracking cookies.
 */
export function ContactForm({ firstName }: { firstName: string }) {
  const started = useRef(0);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');

  useEffect(() => {
    started.current = Date.now();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const missing: Errors = {};
    if (!data.name?.trim()) missing.name = 'Please add your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email?.trim() ?? ''))
      missing.email = 'Please enter a valid email address.';
    if ((data.message?.trim().length ?? 0) < 10)
      missing.message = 'Please write a little more (at least 10 characters).';
    if (Object.keys(missing).length) {
      setErrors(missing);
      setProblem('');
      form.querySelector<HTMLElement>(`[name="${Object.keys(missing)[0]}"]`)?.focus();
      return;
    }
    setState('sending');
    setErrors({});
    setProblem('');
    try {
      const r = await fetch('/api/v1/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, elapsed: Date.now() - started.current }),
      });
      if (r.ok) {
        setState('sent');
        form.reset();
        return;
      }
      const body = (await r.json().catch(() => ({}))) as { message?: string; fieldErrors?: Errors };
      if (r.status === 400 && body.fieldErrors) setErrors(body.fieldErrors);
      else setProblem(body.message || 'Could not send right now. Email works every time.');
      setState('idle');
    } catch {
      setProblem('Could not reach the server. Check your connection, or email instead.');
      setState('idle');
    }
  }

  if (state === 'sent') {
    return (
      <div className="pf-form-done" role="status">
        <span className="pf-form-done-icon" aria-hidden="true">
          <Check size={18} />
        </span>
        <p>
          <strong>Message sent.</strong> Thanks! {firstName} usually replies within a day or two.
        </p>
        <button type="button" className="pf-link pf-link-muted" onClick={() => setState('idle')}>
          Send another
        </button>
      </div>
    );
  }

  const field = (name: keyof Errors) => ({
    name,
    id: 'pf-contact-' + name,
    'aria-invalid': !!errors[name] || undefined,
    'aria-describedby': errors[name] ? 'pf-contact-' + name + '-error' : undefined,
  });
  const error = (name: keyof Errors) =>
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

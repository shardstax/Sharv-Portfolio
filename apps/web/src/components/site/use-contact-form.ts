'use client';

import { useEffect, useRef, useState } from 'react';

export type ContactField = 'name' | 'email' | 'company' | 'message';
export type ContactErrors = Partial<Record<ContactField, string>>;
export type ContactState = 'idle' | 'sending' | 'sent';

/** Checks a submission the same way the server does, so people see problems before sending. */
export function contactProblems(data: Record<string, string>): ContactErrors {
  const missing: ContactErrors = {};
  if (!data.name?.trim()) missing.name = 'Please add your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email?.trim() ?? ''))
    missing.email = 'Please enter a valid email address.';
  if ((data.message?.trim().length ?? 0) < 10)
    missing.message = 'Please write a little more (at least 10 characters).';
  return missing;
}

/**
 * Contact form behaviour with quiet spam protection: a hidden field people never fill, a minimum
 * time on the page, and rate limits on the server. No CAPTCHA, no tracking cookies.
 */
export function useContactForm() {
  const started = useRef(0);
  const [state, setState] = useState<ContactState>('idle');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [problem, setProblem] = useState('');

  useEffect(() => {
    started.current = Date.now();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const missing = contactProblems(data);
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
      const body = (await r.json().catch(() => ({}))) as { message?: string; fieldErrors?: ContactErrors };
      if (r.status === 400 && body.fieldErrors) setErrors(body.fieldErrors);
      else setProblem(body.message || 'Could not send right now. Email works every time.');
      setState('idle');
    } catch {
      setProblem('Could not reach the server. Check your connection, or email instead.');
      setState('idle');
    }
  }

  return { state, errors, problem, submit, reset: () => setState('idle') };
}

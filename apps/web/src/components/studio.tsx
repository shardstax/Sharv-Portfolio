'use client';
import Image from 'next/image';
import { MediaPicker } from '@/components/media-picker';
import { RevisionHistory } from '@/components/revision-history';
import { csrf, mutate, validationErrors } from '@/lib/studio-api';
import { FieldError, fieldError } from '@/components/field-error';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Profile } from '@/lib/types';
type ProfileForm = Profile & { email: string; github: string | null; linkedin: string | null };
type Draft = { profile: ProfileForm; version: number; published: boolean };
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      const r = await mutate('/api/v1/auth/login', 'POST', {
        email: form.get('email'),
        password: form.get('password'),
      });
      if (!r.ok) {
        setError(
          r.status === 429 ? 'Too many attempts. Please try again later.' : 'Invalid email or password.',
        );
        return;
      }
      router.replace('/studio');
    } catch {
      setError('Cannot connect to the API.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form method="post" onSubmit={submit} className="studio-form">
      <label>
        Email
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" disabled={busy}>
        {busy ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
const fields: {
  key: 'name' | 'role' | 'location' | 'tagline' | 'intro' | 'about' | 'email' | 'github' | 'linkedin';
  label: string;
  type?: string;
  multiline?: boolean;
}[] = [
  { key: 'name', label: 'Name' },
  { key: 'role', label: 'Role' },
  { key: 'location', label: 'Location (optional, leave blank to hide it)' },
  { key: 'tagline', label: 'Hero tagline' },
  { key: 'intro', label: 'Hero introduction', multiline: true },
  { key: 'about', label: 'About', multiline: true },
  { key: 'email', label: 'Contact email', type: 'email' },
  { key: 'github', label: 'GitHub URL', type: 'url' },
  { key: 'linkedin', label: 'LinkedIn URL', type: 'url' },
];
export function ProfileEditor() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [portraitFile, setPortraitFile] = useState<File | null>(null);
  const [portraitDescription, setPortraitDescription] = useState('');
  const dirty = !!form && !!draft && JSON.stringify(form) !== JSON.stringify(draft.profile);
  useEffect(() => {
    fetch('/api/v1/admin/profile', { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw new Error();
        const d = (await r.json()) as Draft;
        setDraft(d);
        setForm(d.profile);
      })
      .catch(() => setMessage('Could not load profile. Check that the API is running.'));
  }, [router]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !form) return;
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      const r = await mutate('/api/v1/admin/profile', 'PUT', { profile: form, version: draft.version });
      if (r.status === 409) {
        setMessage('This draft changed elsewhere. Reload to continue.');
        return;
      }
      if (!r.ok) {
        setErrors(await validationErrors(r));
        setMessage('Could not save. Check the fields and try again.');
        return;
      }
      const d = (await r.json()) as Draft;
      setDraft(d);
      setForm(d.profile);
      setMessage('Draft saved. The public site has not changed.');
    } catch {
      setMessage('Could not connect to the API.');
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    if (!draft || dirty) return;
    setBusy(true);
    setMessage('');
    try {
      const r = await mutate('/api/v1/admin/profile/publish', 'POST', { version: draft.version });
      if (r.status === 409) {
        setMessage('This draft changed elsewhere. Reload to continue.');
        return;
      }
      if (!r.ok) throw new Error();
      const d = (await r.json()) as Draft;
      setDraft(d);
      setMessage('Published. The public site now uses this profile.');
    } catch {
      setMessage('Could not publish. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function uploadPortrait() {
    if (!form || !portraitFile || !portraitDescription.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      const t = await csrf();
      const body = new FormData();
      body.set('file', portraitFile);
      body.set('altText', portraitDescription.trim());
      const r = await fetch('/api/v1/admin/media', {
        method: 'POST',
        headers: { [t.headerName]: t.token },
        body,
      });
      if (!r.ok) {
        setMessage('Upload failed. Choose a valid JPEG, PNG, or WebP under 10 MB.');
        return;
      }
      const asset = (await r.json()) as { id: string; altText: string };
      setForm({ ...form, portraitMediaId: asset.id, portraitAlt: asset.altText });
      setPortraitFile(null);
      setPortraitDescription('');
      setMessage('Portrait uploaded privately. Save and publish to make it visible.');
    } catch {
      setMessage('Could not upload the portrait.');
    } finally {
      setBusy(false);
    }
  }
  async function uploadResume() {
    if (!form || !resumeFile) return;
    setBusy(true);
    setMessage('');
    try {
      const t = await csrf();
      const body = new FormData();
      body.set('file', resumeFile);
      body.set('altText', 'Resume');
      const r = await fetch('/api/v1/admin/media', {
        method: 'POST',
        headers: { [t.headerName]: t.token },
        body,
      });
      if (!r.ok) {
        setMessage('Upload failed. Choose a valid PDF under 15 MB.');
        return;
      }
      const asset = (await r.json()) as { id: string };
      setForm({ ...form, resumeMediaId: asset.id });
      setResumeFile(null);
      setMessage('Resume uploaded privately. Save and publish to make it available.');
    } catch {
      setMessage('Could not upload the resume.');
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    try {
      await mutate('/api/v1/auth/logout', 'POST');
      router.replace('/studio/login');
    } catch {
      setMessage('Could not sign out. Try again.');
    }
  }
  return (
    <div className="studio-wrap">
      <header className="studio-top">
        <div>
          <h1>
            Profile<span>.</span>
          </h1>
          <p className="studio-muted">Manage your public introduction and contact details.</p>
        </div>
        <div className="studio-actions">
          <button onClick={logout} className="button outline">
            Sign out
          </button>
        </div>
      </header>
      {!form || !draft ? (
        <p role="status">{message || 'Loading...'}</p>
      ) : (
        <>
          <div className="studio-status">
            <span>{dirty ? 'Unsaved changes' : draft.published ? 'Published' : 'Draft saved'}</span>
            <button type="button" className="text-link" onClick={() => setPreview(!preview)}>
              {preview ? 'Hide preview' : 'Preview draft'}
            </button>
          </div>
          {preview && (
            <section className="studio-preview">
              <p className="eyebrow">DRAFT PREVIEW</p>
              <h2>
                {form.name}
                <span>.</span>
              </h2>
              <h3>{form.tagline}</h3>
              <p>{form.intro}</p>
            </section>
          )}
          <form onSubmit={save} className="studio-form studio-card">
            {fields.map((f) => (
              <label key={f.key}>
                {f.label}
                {f.multiline ? (
                  <textarea
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    required
                    rows={f.key === 'about' ? 5 : 3}
                  />
                ) : (
                  <input
                    type={f.type || 'text'}
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    required={f.key !== 'github' && f.key !== 'linkedin' && f.key !== 'location'}
                  />
                )}
                <FieldError message={fieldError(errors, 'profile.' + f.key)} />
              </label>
            ))}
            <div className="studio-media">
              <div className="studio-section-heading">
                <h2>Additional links</h2>
                <button
                  type="button"
                  className="text-link"
                  disabled={(form.socialLinks?.length ?? 0) >= 10}
                  onClick={() =>
                    setForm({ ...form, socialLinks: [...(form.socialLinks ?? []), { label: '', url: '' }] })
                  }
                >
                  Add link +
                </button>
              </div>
              {(form.socialLinks ?? []).map((link, i) => (
                <div className="studio-case-section" key={i}>
                  <label>
                    Label
                    <input
                      required
                      maxLength={40}
                      value={link.label}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: (form.socialLinks ?? []).map((item, n) =>
                            n === i ? { ...item, label: e.target.value } : item,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    HTTPS URL
                    <input
                      required
                      type="url"
                      value={link.url}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: (form.socialLinks ?? []).map((item, n) =>
                            n === i ? { ...item, url: e.target.value } : item,
                          ),
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      setForm({ ...form, socialLinks: (form.socialLinks ?? []).filter((_, n) => n !== i) })
                    }
                  >
                    Remove link
                  </button>
                </div>
              ))}
            </div>
            <div className="studio-media">
              <h2>Portrait</h2>
              <p className="studio-muted">
                Optional genuine portrait. It stays private until this profile is published.
              </p>
              {form.portraitMediaId && (
                <>
                  <div className="studio-media-preview">
                    <Image
                      src={'/api/v1/admin/media/' + form.portraitMediaId}
                      alt={form.portraitAlt || 'Portrait'}
                      fill
                      sizes="500px"
                      unoptimized
                    />
                  </div>
                  <label>
                    Portrait alt text
                    <input
                      required
                      maxLength={250}
                      value={form.portraitAlt || ''}
                      onChange={(e) => setForm({ ...form, portraitAlt: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setForm({ ...form, portraitMediaId: null, portraitAlt: null })}
                  >
                    Remove portrait
                  </button>
                </>
              )}
              <MediaPicker
                type="image"
                disabled={busy}
                onSelect={(asset) =>
                  setForm({ ...form, portraitMediaId: asset.id, portraitAlt: asset.altText })
                }
              />
              <label>
                Choose image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPortraitFile(e.target.files?.[0] || null)}
                />
              </label>
              <label>
                Image description
                <input
                  maxLength={250}
                  value={portraitDescription}
                  onChange={(e) => setPortraitDescription(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="button outline"
                disabled={busy || !portraitFile || !portraitDescription.trim()}
                onClick={uploadPortrait}
              >
                Upload portrait
              </button>
            </div>
            <div className="studio-media">
              <h2>Resume</h2>
              <p className="studio-muted">
                Optional PDF. It remains private until this profile is published.
              </p>
              {form.resumeMediaId && (
                <div className="studio-actions">
                  <a
                    className="text-link"
                    href={'/api/v1/admin/media/' + form.resumeMediaId}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View selected PDF
                  </a>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setForm({ ...form, resumeMediaId: null })}
                  >
                    Remove
                  </button>
                </div>
              )}
              <MediaPicker
                type="pdf"
                disabled={busy}
                onSelect={(asset) => setForm({ ...form, resumeMediaId: asset.id })}
              />
              <label>
                Choose PDF
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="button"
                className="button outline"
                disabled={busy || !resumeFile}
                onClick={uploadResume}
              >
                Upload PDF
              </button>
            </div>
            <div className="studio-actions">
              <button className="button primary" disabled={busy || !dirty}>
                Save draft
              </button>
              <button
                type="button"
                className="button outline"
                onClick={publish}
                disabled={busy || dirty || draft.published}
              >
                Publish
              </button>
            </div>
            {message && (
              <p role="status" className="studio-message">
                {message}
              </p>
            )}
          </form>
          <RevisionHistory kind="profile" version={draft.version} disabled={dirty || busy} />
        </>
      )}
    </div>
  );
}

'use client';
import { ProjectLineup } from './project-lineup';
import { SiteCopySettings } from './site-copy-settings';
import type { SiteCopy } from '@/lib/site-copy';
import { RevisionHistory } from '@/components/revision-history';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mutate, validationErrors } from '@/lib/studio-api';
import { FieldError, fieldError } from '@/components/field-error';
import type { SectionConfig } from '@/lib/types';
import { githubUsernameFromProfile } from '@/server/github-pulse-core';
type Settings = {
  siteTitle: string;
  siteDescription: string;
  canonicalOrigin: string | null;
  theme: { preset: string; accent: string; heroMotifEnabled: boolean };
  sections: SectionConfig[];
  featuredProjectsLimit: number;
  projectLineup?: { slug: string; featured: boolean }[];
  copy?: SiteCopy;
  bookingUrl?: string | null;
  contactForm?: boolean;
  githubPulse: { lab: boolean; site: boolean; username: string };
};
type Draft = { config: Settings; version: number; published: boolean };
export function SettingsEditor() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [profileGitHubUsername, setProfileGitHubUsername] = useState('');
  const dirty = !!form && !!draft && JSON.stringify(form) !== JSON.stringify(draft.config);
  useEffect(() => {
    fetch('/api/v1/admin/site-config', { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw Error();
        const d = (await r.json()) as Draft;
        setDraft(d);
        setForm(d.config);
      })
      .catch(() => setMessage('Could not load settings. Check the API connection.'));
  }, [router]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/public/profile', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setProfileGitHubUsername(githubUsernameFromProfile(await response.json()));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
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
      const r = await mutate('/api/v1/admin/site-config', 'PUT', { config: form, version: draft.version });
      if (r.status === 409) {
        setMessage('Settings changed elsewhere. Reload to continue.');
        return;
      }
      if (!r.ok) {
        setErrors(await validationErrors(r));
        setMessage('Could not save. Check the fields, section order, and comparison image dimensions.');
        return;
      }
      const d = (await r.json()) as Draft;
      setDraft(d);
      setForm(d.config);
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
      const r = await mutate('/api/v1/admin/site-config/publish', 'POST', { version: draft.version });
      if (!r.ok) throw Error();
      const d = (await r.json()) as Draft;
      setDraft(d);
      setMessage('Settings published.');
    } catch {
      setMessage('Could not publish. Reload and try again.');
    } finally {
      setBusy(false);
    }
  }
  function updateSection(index: number, values: Partial<SectionConfig>) {
    if (form)
      setForm({ ...form, sections: form.sections.map((s, i) => (i === index ? { ...s, ...values } : s)) });
  }
  return (
    <div className="studio-wrap">
      <header className="studio-top">
        <div>
          <h1>
            Settings<span>.</span>
          </h1>
          <p className="studio-muted">Control the site and its published sections.</p>
        </div>
      </header>
      {!form || !draft ? (
        <p role="status">{message || 'Loading...'}</p>
      ) : (
        <>
          <div className="studio-status">
            {dirty ? 'Unsaved changes' : draft.published ? 'Published' : 'Draft saved'}
          </div>
          <form className="studio-form studio-card" onSubmit={save}>
            <p className="studio-note">
              <strong>Browser tab title</strong>
              <br />
              The portfolio name comes from the <a href="/studio">Profile</a> settings.
            </p>
            <label>
              Site description
              <textarea
                required
                maxLength={300}
                rows={3}
                value={form.siteDescription}
                onChange={(e) => setForm({ ...form, siteDescription: e.target.value })}
              />
              <FieldError message={fieldError(errors, 'config.siteDescription')} />
            </label>
            <label>
              Canonical origin (optional)
              <input
                type="url"
                value={form.canonicalOrigin || ''}
                onChange={(e) => setForm({ ...form, canonicalOrigin: e.target.value || null })}
                placeholder="https://example.com"
              />
              <FieldError message={fieldError(errors, 'config.canonicalOrigin')} />
              <small>Use your HTTPS domain without a path when it is ready.</small>
            </label>
            <label>
              Accent color
              <input
                type="color"
                value={form.theme.accent}
                onChange={(e) => setForm({ ...form, theme: { ...form.theme, accent: e.target.value } })}
              />
            </label>
            <label className="studio-check">
              <input
                type="checkbox"
                checked={form.theme.heroMotifEnabled}
                onChange={(e) =>
                  setForm({ ...form, theme: { ...form.theme, heroMotifEnabled: e.target.checked } })
                }
              />{' '}
              Show the animated project flow in the hero
            </label>
            <label>
              Featured project limit
              <input
                type="number"
                min={0}
                max={12}
                value={form.featuredProjectsLimit}
                onChange={(e) => setForm({ ...form, featuredProjectsLimit: Number(e.target.value) })}
              />
            </label>
            <fieldset className="studio-relations">
              <legend>Contact</legend>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.contactForm !== false}
                  onChange={(e) => setForm({ ...form, contactForm: e.target.checked })}
                />{' '}
                Show the contact form (messages arrive in Studio → Messages)
              </label>
              <label style={{ width: '100%' }}>
                Book-a-call link (optional, e.g. Cal.com or Calendly)
                <input
                  type="url"
                  placeholder="https://cal.com/your-name"
                  value={form.bookingUrl ?? ''}
                  onChange={(e) => setForm({ ...form, bookingUrl: e.target.value || null })}
                />
                <FieldError message={fieldError(errors, 'config.bookingUrl')} />
              </label>
            </fieldset>
            <fieldset className="studio-relations" disabled={busy}>
              <legend>GitHub pulse</legend>
              <p className="studio-muted">
                Shows recent public GitHub activity. Leave the username blank to use the published profile
                link.
              </p>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.githubPulse.lab}
                  onChange={(e) =>
                    setForm({ ...form, githubPulse: { ...form.githubPulse, lab: e.target.checked } })
                  }
                />{' '}
                Show on the Lab
              </label>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={form.githubPulse.site}
                  onChange={(e) =>
                    setForm({ ...form, githubPulse: { ...form.githubPulse, site: e.target.checked } })
                  }
                />{' '}
                Show on the main site
              </label>
              <label style={{ width: '100%' }}>
                GitHub username
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={39}
                  placeholder={profileGitHubUsername}
                  value={form.githubPulse.username}
                  onChange={(e) =>
                    setForm({ ...form, githubPulse: { ...form.githubPulse, username: e.target.value } })
                  }
                />
                <FieldError message={fieldError(errors, 'config.githubPulse.username')} />
              </label>
            </fieldset>
            <SiteCopySettings
              value={form.copy ?? {}}
              disabled={busy}
              onChange={(copy) => setForm({ ...form, copy })}
            />
            <ProjectLineup
              value={form.projectLineup ?? []}
              limit={form.featuredProjectsLimit ?? 4}
              disabled={busy}
              onChange={(projectLineup) => setForm({ ...form, projectLineup })}
            />
            <div>
              <h2 className="studio-subtitle">Sections</h2>
              <p className="studio-muted">
                Lower numbers appear first. Journal remains hidden until it has published articles.
              </p>
            </div>
            {form.sections.map((section, i) => (
              <div className="studio-section-setting" key={section.key}>
                <div className="studio-section-heading">
                  <strong>{section.key}</strong>
                  <label>
                    Order
                    <input
                      type="number"
                      value={section.order}
                      onChange={(e) => updateSection(i, { order: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <label>
                  Navigation label
                  <input
                    required
                    maxLength={40}
                    value={section.label}
                    onChange={(e) => updateSection(i, { label: e.target.value })}
                  />
                </label>
                <div className="studio-actions">
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      disabled={section.key === 'hero' || section.key === 'contact'}
                      checked={section.enabled}
                      onChange={(e) => updateSection(i, { enabled: e.target.checked })}
                    />{' '}
                    Enabled
                  </label>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={section.showInNav}
                      onChange={(e) => updateSection(i, { showInNav: e.target.checked })}
                    />{' '}
                    Show in navigation
                  </label>
                </div>
              </div>
            ))}
            <div className="studio-actions">
              <button className="button primary" disabled={busy || !dirty}>
                Save draft
              </button>
              <button
                type="button"
                className="button outline"
                disabled={busy || dirty || draft.published}
                onClick={publish}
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
          <RevisionHistory kind="site-config" version={draft.version} disabled={dirty || busy} />
        </>
      )}
    </div>
  );
}

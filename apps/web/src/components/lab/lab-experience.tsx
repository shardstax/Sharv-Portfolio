'use client';

import dynamic from 'next/dynamic';
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { LabSettings } from '@/server/validation';
import type { ContactLinks, ExperienceEntry, SkillCategory } from '@/lib/types';
import { buildConstellation, type LabProject } from './constellation';
import { journeyRoles } from './journey';
import { LabChrome } from './chrome/lab-chrome';
import { BootScreen, rememberBoot, shouldBoot } from './chrome/boot-screen';
import { Cursor } from './chrome/cursor';
import { contentSections, LabStore } from './lab-store';
import { detectTier, type Tier } from './quality';
import { Hero } from './sections/hero';
import { Portrait } from './sections/portrait';
import { Experience } from './sections/experience';
import { Skills } from './sections/skills';
import { Work } from './sections/work';
import { Beyond } from './sections/beyond';
import { Contact } from './sections/contact';
import { useLabPointer, useLabScroll } from './use-lab-scroll';
import type { LabWork } from './work';

const LabCanvas = dynamic(() => import('./lab-canvas'), { ssr: false });

class CanvasBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function LabExperience({
  lab,
  name,
  role,
  experience,
  skills,
  projects,
  works,
  contact,
  resume,
  contactForm,
  fonts,
  displayFamily,
}: {
  lab: LabSettings;
  name: string;
  role: string;
  experience: ExperienceEntry[];
  skills: SkillCategory[];
  projects: LabProject[];
  works: LabWork[];
  contact: ContactLinks;
  resume: boolean;
  contactForm: boolean;
  fonts: string;
  displayFamily: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [store] = useState(() => new LabStore());
  // Beyond code only appears once it has something to show.
  const sections = useMemo(
    () => contentSections(lab).filter((s) => s.key !== 'beyond' || lab.beyond.length > 0),
    [lab],
  );
  const roles = useMemo(() => journeyRoles(experience, skills), [experience, skills]);
  const constellation = useMemo(() => buildConstellation(skills, projects), [skills, projects]);
  const initials = name
    .trim()
    .split(/\s+/u)
    .map((part) => Array.from(part)[0])
    .filter(Boolean)
    .slice(0, 3)
    .join('')
    .toUpperCase();
  const [tier, setTier] = useState<Tier | null>(null);
  const [ready, setReady] = useState(false);
  const [boot, setBoot] = useState(false);
  const [bootMode] = useState(() =>
    lab.sections.some((section) => section.key === 'boot' && section.enabled) ? lab.bootMode : 'off',
  );
  const [reduced, setReduced] = useState(true);
  const [mouse, setMouse] = useState(false);
  const [orb, setOrb] = useState(false);
  const [nameReady, setNameReady] = useState(false);
  const portrait = sections.some((s) => s.key === 'portrait') ? lab.portrait : undefined;
  const { active, activeRole } = useLabScroll(root, sections, store, reduced || !tier);
  useLabPointer(store, !!tier && !reduced);
  const finishBoot = useCallback(() => {
    rememberBoot();
    store.update({ booting: false });
    setBoot(false);
    store.invalidate?.();
  }, [store]);
  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback(() => {
    store.update({ booting: false });
    setTier(null);
    setReady(true);
    setBoot(false);
  }, [store]);
  const onOrb = useCallback(() => setOrb(true), []);
  const onNameReady = useCallback(() => setNameReady(true), []);
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    let cancelled = false;
    const preferences = () => {
      store.update({ reduced: motion.matches });
      setReduced(motion.matches);
      setMouse(fine.matches);
      if (motion.matches) {
        store.update({ booting: false });
        setBoot(false);
      }
      store.invalidate?.();
    };
    queueMicrotask(() => {
      if (cancelled) return;
      preferences();
      let detected: Tier | null = null;
      try {
        detected = detectTier();
      } catch {}
      const booting = !!detected && !motion.matches && shouldBoot(bootMode);
      store.update({ tier: detected ?? 'low', booting });
      setTier(detected);
      setBoot(booting);
      setReady(!detected);
    });
    motion.addEventListener('change', preferences);
    fine.addEventListener('change', preferences);
    return () => {
      cancelled = true;
      motion.removeEventListener('change', preferences);
      fine.removeEventListener('change', preferences);
    };
  }, [bootMode, store]);
  const staticMode = !tier || !ready;
  return (
    <div
      className={`lab ${fonts}`}
      ref={root}
      data-lab-mode={tier ? 'webgl' : 'static'}
      data-lab-tier={tier ?? 'low'}
      data-lab-ready={ready}
      data-enhanced={!staticMode}
      data-particle-name={!staticMode && nameReady}
      style={{ '--lab-accent': lab.accent, '--lab-secondary': lab.accentSecondary } as CSSProperties}
    >
      <div className="lab-stars" aria-hidden="true" />
      {tier && (
        <CanvasBoundary onFailure={onFailure}>
          <LabCanvas
            store={store}
            name={name}
            family={displayFamily}
            accent={lab.accent}
            secondary={lab.accentSecondary}
            portrait={portrait}
            roleCount={sections.some((s) => s.key === 'experience') ? roles.length : 0}
            constellation={sections.some((s) => s.key === 'skills') ? constellation : undefined}
            contact={sections.some((s) => s.key === 'contact')}
            onReady={onReady}
            onFailure={onFailure}
            onOrb={onOrb}
            onNameReady={onNameReady}
          />
        </CanvasBoundary>
      )}
      <div inert={boot}>
        <LabChrome
          initials={initials}
          sections={sections}
          store={store}
          active={active}
          soundDefault={lab.soundDefault}
        />
        <main id="lab-content" tabIndex={-1}>
          {sections.map(({ key, title }, i) => (
            <section
              className="lab-section"
              key={key}
              id={`lab-${key}`}
              data-lab-section={key}
              aria-label={title}
              tabIndex={-1}
            >
              {key === 'hero' ? (
                <Hero name={name} role={role} copy={lab.copy} hasNext={i < sections.length - 1} />
              ) : key === 'portrait' ? (
                <Portrait
                  copy={lab.copy}
                  portrait={lab.portrait}
                  staticMode={staticMode}
                  orb={orb}
                  reduced={reduced}
                  store={store}
                />
              ) : key === 'experience' ? (
                <Experience
                  title={title}
                  roles={roles}
                  activeRole={activeRole}
                  motion={!staticMode && !reduced}
                />
              ) : key === 'skills' ? (
                <Skills title={title} model={constellation} store={store} staticMode={staticMode} />
              ) : key === 'work' ? (
                <Work title={title} works={works} reduced={reduced || staticMode} />
              ) : key === 'beyond' ? (
                <Beyond title={title} items={lab.beyond} motion={!staticMode && !reduced} />
              ) : (
                <Contact
                  title={title}
                  text={lab.copy.contactText}
                  footerLine={lab.copy.footerLine}
                  name={name}
                  contact={contact}
                  resume={resume}
                  form={contactForm}
                />
              )}
            </section>
          ))}
        </main>
      </div>
      {boot && <BootScreen initials={initials} onFinish={finishBoot} />}
      {tier && mouse && !reduced && <Cursor />}
    </div>
  );
}

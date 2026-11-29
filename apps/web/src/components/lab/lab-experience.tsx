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
import { Cursor } from './chrome/cursor';
import { LabChrome } from './chrome/lab-chrome';
import { LabGate, rememberVisit, shouldAsk, type GateStep } from './chrome/lab-gate';
import { useLabSound } from './sound';
import { contentSections, LabStore } from './lab-store';
import { useLabMagnets } from './motion/use-lab-magnets';
import { askForTilt, useDeviceTilt } from './motion/use-device-tilt';
import { useLabHolds } from './motion/use-lab-holds';
import { toTop, useLabLanding } from './motion/use-lab-landing';
import { useLabTilt } from './motion/use-lab-tilt';
import { useLabReveal } from './motion/use-lab-reveal';
import { labMoment, labVisit } from './lab-analytics';
import { detectTier, type Tier } from './quality';
import { SKIES, skyPhase, type SkyPhase } from './sky';
import { Hero } from './sections/hero';
import { Portrait } from './sections/portrait';
import { Experience } from './sections/experience';
import { Skills } from './sections/skills';
import { Work } from './sections/work';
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
  const sections = useMemo(() => contentSections(lab), [lab]);
  const hasExperience = sections.some((section) => section.key === 'experience');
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
  const [detected, setDetected] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [portraitReady, setPortraitReady] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [entered, setEntered] = useState(false);
  const [gate, setGate] = useState(true);
  const [ask, setAsk] = useState(false);
  const [bootMode] = useState(() =>
    lab.sections.some((section) => section.key === 'boot' && section.enabled) ? lab.bootMode : 'off',
  );
  const sound = useLabSound(
    lab.soundDefault,
    lab.musicMediaId ? `/api/v1/public/media/${lab.musicMediaId}` : null,
    lab.musicVolume,
  );
  const [reduced, setReduced] = useState(true);
  // The sky follows the visitor's own clock, so it is only known in the browser.
  const [sky, setSky] = useState<SkyPhase>('night');
  const [mouse, setMouse] = useState(false);
  const [orb, setOrb] = useState(false);
  const [nameReady, setNameReady] = useState(false);
  const portrait = sections.some((s) => s.key === 'portrait') ? lab.portrait : undefined;
  const { active, activeRole } = useLabScroll(root, sections, store, reduced || !tier);
  const motion = entered && !reduced;
  useLabReveal(root, motion);
  useLabLanding();
  useLabHolds(root, sections);
  useLabMagnets(root, motion && mouse);
  useLabTilt(root, motion && mouse);
  useLabPointer(store, !!tier && !reduced);
  useDeviceTilt(store, !!tier && !reduced);
  const enter = useCallback(
    (withSound: boolean | null) => {
      if (withSound !== null) sound.choose(withSound);
      void askForTilt();
      if (withSound) window.setTimeout(() => sound.cue('bloom'), 120);
      rememberVisit();
      labMoment('enter', withSound === null ? 'returning' : withSound ? 'sound' : 'quiet');
      // Whatever the browser restored or a link asked for, the story starts at the name.
      toTop();
      store.update({ booting: false });
      setEntered(true);
      store.invalidate?.();
      window.setTimeout(() => setGate(false), 900);
    },
    [sound, store],
  );
  useEffect(labVisit, []);
  useEffect(() => {
    store.update({ cue: sound.cue, score: sound.score, muffle: sound.muffle });
    return () => store.update({ cue: null, score: null, muffle: null });
  }, [store, sound]);
  const arrived = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!entered || !active) return;
    labMoment('section', active);
    // A rush of air each time the particles carry the visitor to another chapter.
    if (arrived.current && arrived.current !== active) sound.cue('whoosh');
    arrived.current = active;
  }, [entered, active, sound]);
  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback(() => {
    setTier(null);
    setReady(true);
  }, []);
  const onPortraitReady = useCallback(() => setPortraitReady(true), []);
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
      store.invalidate?.();
    };
    queueMicrotask(() => {
      if (cancelled) return;
      preferences();
      let detected: Tier | null = null;
      try {
        detected = detectTier();
      } catch {}
      // Nothing animates until the visitor is through the gate.
      store.update({ tier: detected ?? 'low', booting: true });
      setTier(detected);
      setAsk(shouldAsk(bootMode));
      setDetected(true);
      setSky(skyPhase(new Date().getHours()));
      setReady(!detected);
    });
    document.fonts.ready.then(() => !cancelled && setFontsReady(true));
    // Never hold anyone at the door: after a while the gate opens with whatever has loaded.
    const patience = window.setTimeout(() => !cancelled && setStalled(true), 15000);
    motion.addEventListener('change', preferences);
    fine.addEventListener('change', preferences);
    return () => {
      cancelled = true;
      clearTimeout(patience);
      motion.removeEventListener('change', preferences);
      fine.removeEventListener('change', preferences);
    };
  }, [bootMode, store]);
  const staticMode = !tier || !ready;
  const steps: GateStep[] = [
    { label: 'Loading type', done: fontsReady },
    ...(tier
      ? [
          { label: 'Gathering light for the name', done: nameReady },
          ...(portrait?.frontMediaId ? [{ label: 'Sampling the portrait', done: portraitReady }] : []),
          { label: 'Warming up the scene', done: ready },
        ]
      : []),
  ];
  const gateReady = detected && (stalled || steps.every((step) => step.done));
  return (
    <div
      className={`lab ${fonts}`}
      ref={root}
      data-lab-mode={tier ? 'webgl' : 'static'}
      data-lab-tier={tier ?? 'low'}
      data-lab-ready={ready}
      data-enhanced={!staticMode}
      data-particle-name={!staticMode && nameReady}
      data-entered={entered}
      data-sky={sky}
      style={
        {
          '--lab-accent': lab.accent,
          '--lab-secondary': lab.accentSecondary,
          '--lab-sky-glow': SKIES[sky].glow,
          '--lab-sky-height': SKIES[sky].height,
        } as CSSProperties
      }
    >
      <noscript>
        <style>
          {'.lab .lab-gate{display:none}.lab[data-entered] :is(main,.lab-name,.lab-bar){visibility:visible}'}
        </style>
      </noscript>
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
            experience={hasExperience}
            work={sections.some((s) => s.key === 'work')}
            roleCount={hasExperience ? roles.length : 0}
            constellation={sections.some((s) => s.key === 'skills') ? constellation : undefined}
            onReady={onReady}
            onFailure={onFailure}
            onOrb={onOrb}
            onNameReady={onNameReady}
            onPortraitReady={onPortraitReady}
            ground={SKIES[sky].ground}
          />
        </CanvasBoundary>
      )}
      <div className="lab-sky" aria-hidden="true" />
      <div inert={!entered}>
        <LabChrome
          initials={initials}
          sections={sections}
          store={store}
          active={active}
          sound={sound}
          motion={motion}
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
              <div className="lab-hold">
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
                    name={name}
                    footerLine={lab.copy.footerLine}
                    mainSiteLink={lab.mainSiteLink}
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
                  <Work title={title} works={works} reduced={reduced || staticMode} store={store} />
                ) : (
                  <Contact
                    title={title}
                    text={lab.copy.contactText}
                    name={name}
                    contact={contact}
                    resume={resume}
                    form={contactForm}
                    store={store}
                  />
                )}
              </div>
            </section>
          ))}
        </main>
      </div>
      {gate && <LabGate initials={initials} steps={steps} ready={gateReady} ask={ask} onEnter={enter} />}
      {mouse && !reduced && <Cursor />}
    </div>
  );
}

import type { LabSettings } from '@/server/validation';
import type { Tier } from './quality';
import type { ProjectPoint } from './constellation';
import type { SoundCue } from './sound-cues';

export type SectionKey = Exclude<LabSettings['sections'][number]['key'], 'boot'>;
export type LabSection = { key: SectionKey; title: string };
/**
 * `progress` runs from the section's top entering the screen to its bottom leaving it; `through`
 * runs only while it fills the screen (its top at the top, until its bottom reaches the bottom),
 * which is when a held section animates in step with the scroll.
 */
export type SectionFrame = { progress: number; through: number; coverage: number; nearby: boolean };
export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

/**
 * The Lab always tells the story in this order: the name, the journey through experience,
 * skills and work, a way to get in touch, and finally the face and the principle behind it.
 */
export const SECTION_ORDER = [
  'hero',
  'experience',
  'skills',
  'work',
  'contact',
  'portrait',
] as const satisfies readonly SectionKey[];

const fallbackTitles: Record<(typeof SECTION_ORDER)[number], string> = {
  hero: 'Hero',
  experience: 'Experience',
  skills: 'Skills',
  work: 'Selected work',
  contact: 'Contact',
  portrait: 'Principle',
};

export function contentSections(lab: LabSettings): LabSection[] {
  const enabled = new Set(lab.sections.filter((section) => section.enabled).map((section) => section.key));
  return SECTION_ORDER.filter((key) => enabled.has(key)).map((key) => ({
    key,
    title:
      key === 'hero' || key === 'portrait'
        ? fallbackTitles[key]
        : lab.copy[`${key}Title`] || fallbackTitles[key],
  }));
}

export function sectionFrame(top: number, height: number, viewport: number): SectionFrame {
  return {
    progress: clamp((viewport - top) / (height + viewport)),
    through: clamp(-top / Math.max(1, height - viewport)),
    coverage: clamp((Math.min(top + height, viewport) - Math.max(0, top)) / viewport),
    nearby: top < viewport * 2 && top + height > -viewport,
  };
}

type PaintConstellation = (project: ProjectPoint, width: number, height: number) => void;

/** Rectangles are in viewport coordinates, in document order. */
export function journeyStage(rects: readonly { top: number; height: number }[], viewport: number) {
  for (let i = 0; i < rects.length - 1; i++) {
    const end = rects[i].top + Math.max(0, rects[i].height - viewport);
    if (end >= 0) return i;
    const next = rects[i + 1].top;
    if (next > 0) return i - end / (next - end);
  }
  return Math.max(0, rects.length - 1);
}

/** Each card centre is a station, even when expanded cards have unequal heights. */
export function roleOrbit(offsets: readonly number[]) {
  if (offsets.length < 2 || offsets[0] >= 0) return 0;
  for (let i = 1; i < offsets.length; i++) {
    if (offsets[i] > 0) {
      return (i - 1 - offsets[i - 1] / (offsets[i] - offsets[i - 1])) / (offsets.length - 1);
    }
  }
  return 1;
}

class ConstellationView {
  private surface: HTMLDivElement | null = null;
  bounds: DOMRect | null = null;
  paint: PaintConstellation | null = null;
  selected = -1;
  yaw = 0;
  pitch = 0;
  private spinX = 0;
  private spinY = 0;
  private dragging = false;

  bind(surface: HTMLDivElement | null, selected: number, paint: PaintConstellation | null) {
    this.surface = surface;
    this.selected = selected;
    this.paint = paint;
    this.measure();
  }

  measure() {
    this.bounds = this.surface?.getBoundingClientRect() ?? null;
  }

  beginDrag() {
    this.dragging = true;
    this.spinX = this.spinY = 0;
  }

  dragBy(dx: number, dy: number, seconds: number) {
    this.yaw += dx * 0.009;
    this.pitch = clamp(this.pitch + dy * 0.007, -1.15, 1.15);
    this.spinX = clamp((dx * 0.009) / seconds, -4, 4);
    this.spinY = clamp((dy * 0.007) / seconds, -3, 3);
  }

  endDrag(keepMomentum: boolean) {
    this.dragging = false;
    if (!keepMomentum) this.spinX = this.spinY = 0;
  }

  advance(seconds: number) {
    if (this.dragging) return false;
    const idle = this.selected < 0 ? 0.067 : 0;
    if (!idle && Math.abs(this.spinX) + Math.abs(this.spinY) < 0.01) return false;
    this.yaw += (idle + this.spinX) * seconds;
    this.pitch = clamp(this.pitch + this.spinY * seconds, -1.15, 1.15);
    const decay = Math.exp(-4 * seconds);
    this.spinX *= decay;
    this.spinY *= decay;
    return true;
  }
}

export class LabStore {
  progress = 0;
  /**
   * Where the particle journey is: a whole number while a section holds the screen (its index in
   * the visible sections), and a fraction while one section hands over to the next.
   */
  stage = 0;
  /** The keys of the visible sections, in order, so a stage number can be read as a section. */
  stageKeys: SectionKey[] = [];
  /** How far the satellite has travelled around the experience planet, from 0 to 1. */
  orbit = 0;
  /** The work carousel's rotation in radians; it only ever grows or shrinks, it never wraps. */
  workSpin = 0;
  /** When the visitor last typed in the contact form, from performance.now(). */
  signalAt = -Infinity;
  velocity = 0;
  measuredAt = 0;
  sections: Partial<Record<SectionKey, SectionFrame>> = {};
  pointer = { x: 0, y: 0, inside: false, pressed: false };
  /** On phones, how far the device is tilted from where it rests, from -1 to 1 on each axis. */
  tilt = { x: 0, y: 0, active: false };
  roleOffsets: number[] = [];
  constellation = new ConstellationView();
  tier: Tier = 'low';
  reduced = true;
  booting = false;
  invalidate: (() => void) | null = null;
  /** Plays an interface sound when sound is on; scenes use it for moments they detect. */
  cue: ((name: SoundCue) => void) | null = null;
  /** Tells the soundtrack how much is happening on screen, from 0 (at rest) to 1. */
  score: ((energy: number) => void) | null = null;
  /** Muffles the soundtrack while the portrait is scattered, from 0 (clear) to 1. */
  muffle: ((amount: number) => void) | null = null;
  navigate: ((key: SectionKey) => void) | null = null;

  update(
    fields: Partial<
      Pick<
        LabStore,
        | 'progress'
        | 'velocity'
        | 'measuredAt'
        | 'stageKeys'
        | 'stage'
        | 'orbit'
        | 'tier'
        | 'reduced'
        | 'booting'
        | 'invalidate'
        | 'navigate'
        | 'cue'
        | 'score'
        | 'muffle'
      >
    >,
  ) {
    Object.assign(this, fields);
  }

  measureSection(key: SectionKey, top: number, height: number, viewport: number) {
    const frame = sectionFrame(top, height, viewport);
    this.sections[key] = frame;
    return frame;
  }

  spinWork(radians: number) {
    this.workSpin = radians;
    this.invalidate?.();
  }

  signal() {
    this.signalAt = performance.now();
    this.invalidate?.();
  }

  /** The skills globe's heading: dragged by the visitor, and turned further by scrolling. */
  skillsYaw() {
    return this.constellation.yaw + (this.sections.skills?.through ?? 0) * Math.PI;
  }

  scatter(pressed: boolean) {
    this.pointer.pressed = pressed;
    this.invalidate?.();
  }

  clearSections() {
    this.sections = {};
    this.stageKeys = [];
    this.stage = this.orbit = 0;
    this.roleOffsets = [];
  }
}

import type { Tier } from './quality';
import type { SoundCue } from './sound-cues';
import type { StoryScene } from './story';

/** One chapter of the story on the stage; `key` is the chapter's id. */
export type LabSection = { key: string; scene: StoryScene; title: string };
/**
 * `progress` runs from the section's top entering the screen to its bottom leaving it; `through`
 * runs only while it fills the screen (its top at the top, until its bottom reaches the bottom),
 * which is when a held section animates in step with the scroll.
 */
export type SectionFrame = { progress: number; through: number; coverage: number; nearby: boolean };
export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

export function sectionFrame(top: number, height: number, viewport: number): SectionFrame {
  return {
    progress: clamp((viewport - top) / (height + viewport)),
    through: clamp(-top / Math.max(1, height - viewport)),
    coverage: clamp((Math.min(top + height, viewport) - Math.max(0, top)) / viewport),
    nearby: top < viewport * 2 && top + height > -viewport,
  };
}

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

/**
 * How much is happening on screen for the soundtrack: the name and the face are big moments,
 * other chapters are calm at rest and swell while the particles fly between them.
 */
export function storyEnergy(stage: number, scenes: readonly StoryScene[]) {
  const resting = scenes[Math.round(stage)];
  if (resting === 'face') return 1;
  if (resting === 'name') return 0.8;
  return Math.max(0.3, Math.sin(Math.PI * (stage - Math.floor(stage))));
}

export class LabStore {
  progress = 0;
  /**
   * Where the story is: a whole number while a chapter holds the screen (its index in the
   * chapters), and a fraction while one chapter hands over to the next.
   */
  stage = 0;
  /** The chapter ids on the page, in order, so a stage number can be read as a chapter. */
  stageKeys: string[] = [];
  /** The scene of each chapter in `stageKeys`. */
  stageScenes: StoryScene[] = [];
  /** Whether the story is playing itself, gliding from chapter to chapter. */
  drift = false;
  /** When the visitor last typed in the contact form, from performance.now(). */
  signalAt = -Infinity;
  velocity = 0;
  measuredAt = 0;
  sections: Record<string, SectionFrame> = {};
  pointer = { x: 0, y: 0, inside: false, pressed: false };
  /** On phones, how far the device is tilted from where it rests, from -1 to 1 on each axis. */
  tilt = { x: 0, y: 0, active: false };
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
  navigate: ((key: string) => void) | null = null;

  update(
    fields: Partial<
      Pick<
        LabStore,
        | 'progress'
        | 'velocity'
        | 'measuredAt'
        | 'stageKeys'
        | 'stageScenes'
        | 'stage'
        | 'drift'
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

  measureSection(key: string, top: number, height: number, viewport: number) {
    const frame = sectionFrame(top, height, viewport);
    this.sections[key] = frame;
    return frame;
  }

  signal() {
    this.signalAt = performance.now();
    this.invalidate?.();
  }

  scatter(pressed: boolean) {
    this.pointer.pressed = pressed;
    this.invalidate?.();
  }

  clearSections() {
    this.sections = {};
    this.stageKeys = [];
    this.stageScenes = [];
    this.stage = 0;
  }
}
